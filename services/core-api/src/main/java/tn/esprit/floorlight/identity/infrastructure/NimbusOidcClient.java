package tn.esprit.floorlight.identity.infrastructure;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.jwk.source.JWKSourceBuilder;
import com.nimbusds.jose.proc.BadJOSEException;
import com.nimbusds.jose.proc.JWSVerificationKeySelector;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.proc.DefaultJWTClaimsVerifier;
import com.nimbusds.jwt.proc.DefaultJWTProcessor;
import java.net.MalformedURLException;
import java.net.URI;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Clock;
import java.time.Duration;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;
import tn.esprit.floorlight.identity.domain.OidcClient;
import tn.esprit.floorlight.identity.domain.OidcIdentity;
import tn.esprit.floorlight.identity.domain.OidcProvider;

/**
 * Le flux code + PKCE chez un fournisseur (ADR-051 D1, ADR-070) : adresse d'autorisation, échange du
 * code, puis l'identité. OpenID Connect : vérification du jeton d'identité par Nimbus (signature par
 * les clés publiées du fournisseur, émetteur, audience, expiration, {@code nonce}). OAuth 2.0
 * (Facebook, X) : lecture du profil avec le jeton d'accès, à l'adresse configurée, en HTTPS ; le
 * jeton d'accès n'est jamais gardé.
 */
@Component
class NimbusOidcClient implements OidcClient {

    private static final String SCOPES = "openid email profile";
    private static final String TENANT_PLACEHOLDER = "{tenantid}";
    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final Set<String> REQUIRED_CLAIMS = Set.of("sub", "iat", "exp");
    /** Le profil OAuth 2.0, lu tel quel : chaque fournisseur range ses champs à sa façon. */
    private static final ParameterizedTypeReference<Map<String, Object>> PROFILE =
            new ParameterizedTypeReference<>() {};

    private final OidcProperties properties;
    private final Clock clock;
    private final RestClient http;
    private final Map<OidcProvider, OidcProperties.Provider> configured = new EnumMap<>(OidcProvider.class);
    private final Map<OidcProvider, DefaultJWTProcessor<SecurityContext>> processors = new ConcurrentHashMap<>();

    NimbusOidcClient(OidcProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        for (OidcProvider provider : OidcProvider.values()) {
            OidcProperties.Provider settings = properties.providers().get(provider.code());
            if (settings != null && settings.isConfigured(provider)) {
                configured.put(provider, settings);
            }
        }
        // HTTP/1.1 : le faux fournisseur local (uvicorn) refuse le passage en HTTP/2 du client du JDK
        HttpClient client = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(TIMEOUT)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(client);
        factory.setReadTimeout(TIMEOUT);
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    @Override
    public Set<OidcProvider> configured() {
        return configured.isEmpty() ? Set.of() : EnumSet.copyOf(configured.keySet());
    }

    @Override
    public String authorizationUrl(
            OidcProvider provider, String state, String nonce, String codeChallenge, String redirectBase) {
        OidcProperties.Provider settings = settingsOf(provider);
        UriComponentsBuilder url = UriComponentsBuilder.fromUriString(settings.authorizationUri())
                .queryParam("response_type", "code")
                .queryParam("client_id", settings.clientId())
                .queryParam("redirect_uri", redirectUri(provider, redirectBase))
                .queryParam("scope", scopesOf(provider, settings))
                .queryParam("state", state)
                .queryParam("code_challenge", codeChallenge)
                .queryParam("code_challenge_method", "S256");
        if (provider.protocol() == OidcProvider.Protocol.OPENID_CONNECT) {
            url.queryParam("nonce", nonce);
        }
        if (provider == OidcProvider.APPLE) {
            // Apple ne rend l'adresse et le nom qu'en réponse POST (form_post)
            url.queryParam("response_mode", "form_post");
        }
        return url.encode().build().toUriString();
    }

    @Override
    public OidcIdentity identify(
            OidcProvider provider, String code, String codeVerifier, String nonce, String redirectBase) {
        OidcProperties.Provider settings = settingsOf(provider);
        TokenResponse tokens = exchange(provider, settings, code, codeVerifier, redirectBase);
        if (provider.protocol() == OidcProvider.Protocol.OAUTH2_PROFILE) {
            return profileIdentity(provider, readProfile(settings, tokens));
        }
        String idToken = tokens.idToken();
        if (idToken == null) {
            throw new OidcFailure("aucun jeton d'identité", null);
        }
        try {
            JWTClaimsSet claims = processorOf(provider, settings).process(idToken, null);
            checkIssuer(settings.issuer(), claims);
            if (!Objects.equals(nonce, claims.getStringClaim("nonce"))) {
                throw new OidcFailure("nonce inattendu", null);
            }
            String email = claims.getStringClaim("email");
            boolean isVerified = provider.trustsEmailVerification() && isTrue(claims.getClaim("email_verified"));
            String name = claims.getStringClaim("name");
            return new OidcIdentity(provider, claims.getSubject(), email, isVerified, name == null ? "" : name);
        } catch (BadJOSEException | JOSEException | ParseException failure) {
            throw new OidcFailure("jeton d'identité refusé", failure);
        }
    }

    /**
     * L'identité lue dans un profil OAuth 2.0 : {@code id} et {@code name}, à la racine (Facebook) ou
     * sous {@code data} (X) ; l'adresse dans {@code email} ou {@code confirmed_email}, jamais tenue pour
     * vérifiée par ces fournisseurs.
     */
    static OidcIdentity profileIdentity(OidcProvider provider, Map<String, Object> body) {
        Map<?, ?> profile = body.get("data") instanceof Map<?, ?> nested ? nested : body;
        String subject = textOf(profile.get("id"));
        if (subject == null) {
            throw new OidcFailure("profil sans identifiant", null);
        }
        String email = textOf(profile.get("email"));
        if (email == null) {
            email = textOf(profile.get("confirmed_email"));
        }
        boolean isVerified = provider.trustsEmailVerification() && isTrue(profile.get("email_verified"));
        String name = textOf(profile.get("name"));
        return new OidcIdentity(provider, subject, email, isVerified, name == null ? "" : name);
    }

    private Map<String, Object> readProfile(OidcProperties.Provider settings, TokenResponse tokens) {
        if (tokens.accessToken() == null) {
            throw new OidcFailure("aucun jeton d'accès", null);
        }
        try {
            Map<String, Object> body = http.get()
                    .uri(settings.userInfoUri())
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokens.accessToken())
                    .retrieve()
                    .body(PROFILE);
            if (body == null) {
                throw new OidcFailure("profil vide", null);
            }
            return body;
        } catch (RestClientException failure) {
            throw new OidcFailure("lecture du profil refusée", failure);
        }
    }

    private static String textOf(Object value) {
        if (value == null) {
            return null;
        }
        String text = value.toString().strip();
        return text.isEmpty() ? null : text;
    }

    private static String scopesOf(OidcProvider provider, OidcProperties.Provider settings) {
        if (settings.scopes() != null && !settings.scopes().isBlank()) {
            return settings.scopes();
        }
        return provider.protocol() == OidcProvider.Protocol.OPENID_CONNECT ? SCOPES : "";
    }

    private TokenResponse exchange(
            OidcProvider provider,
            OidcProperties.Provider settings,
            String code,
            String codeVerifier,
            String redirectBase) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("code", code);
        form.add("redirect_uri", redirectUri(provider, redirectBase));
        form.add("client_id", settings.clientId());
        form.add("code_verifier", codeVerifier);
        form.add(
                "client_secret",
                provider == OidcProvider.APPLE
                        ? AppleClientSecret.create(
                                settings.appleTeamId(),
                                settings.clientId(),
                                settings.appleKeyId(),
                                settings.applePrivateKey(),
                                clock.instant())
                        : settings.clientSecret());
        try {
            RestClient.RequestBodySpec request =
                    http.post().uri(settings.tokenUri()).contentType(MediaType.APPLICATION_FORM_URLENCODED);
            if (provider.protocol() == OidcProvider.Protocol.OAUTH2_PROFILE) {
                // X exige l'authentification HTTP Basic du client ; Facebook lit le secret du formulaire
                request.headers(headers ->
                        headers.setBasicAuth(settings.clientId(), settings.clientSecret(), StandardCharsets.UTF_8));
            }
            TokenResponse response = request.body(form).retrieve().body(TokenResponse.class);
            if (response == null) {
                throw new OidcFailure("aucune réponse du fournisseur", null);
            }
            return response;
        } catch (RestClientException failure) {
            throw new OidcFailure("échange du code refusé", failure);
        }
    }

    /**
     * La réponse du fournisseur : le jeton d'identité (OpenID Connect), ou le jeton d'accès qui lit le
     * profil une fois (OAuth 2.0) ; aucun n'est gardé.
     */
    record TokenResponse(
            @JsonProperty("id_token") String idToken,
            @JsonProperty("access_token") String accessToken) {}

    private DefaultJWTProcessor<SecurityContext> processorOf(OidcProvider provider, OidcProperties.Provider settings) {
        return processors.computeIfAbsent(provider, ignored -> {
            try {
                JWKSource<SecurityContext> keys = JWKSourceBuilder.create(
                                URI.create(settings.jwksUri()).toURL())
                        .retrying(true)
                        .build();
                DefaultJWTProcessor<SecurityContext> processor = new DefaultJWTProcessor<>();
                processor.setJWSKeySelector(new JWSVerificationKeySelector<>(JWSAlgorithm.RS256, keys));
                processor.setJWTClaimsSetVerifier(
                        new DefaultJWTClaimsVerifier<>(settings.clientId(), null, REQUIRED_CLAIMS));
                return processor;
            } catch (MalformedURLException failure) {
                throw new OidcFailure("adresse des clés invalide", failure);
            }
        });
    }

    /** L'émetteur attendu ; pour Microsoft, le locataire du jeton remplace {@code {tenantid}}. */
    static void checkIssuer(String expected, JWTClaimsSet claims) throws ParseException {
        String issuer = claims.getIssuer();
        if (expected.contains(TENANT_PLACEHOLDER)) {
            String tenant = claims.getStringClaim("tid");
            String pattern = Pattern.quote(expected).replace(TENANT_PLACEHOLDER, "\\E[0-9a-f-]{36}\\Q");
            if (tenant == null || issuer == null || !issuer.matches(pattern) || !issuer.contains(tenant)) {
                throw new OidcFailure("émetteur inattendu", null);
            }
            return;
        }
        if (!expected.equals(issuer)) {
            throw new OidcFailure("émetteur inattendu", null);
        }
    }

    private static boolean isTrue(Object claim) {
        return Boolean.TRUE.equals(claim) || "true".equals(claim);
    }

    @Override
    public String redirectBaseFor(String origin) {
        return origin != null && properties.additionalRedirectBaseUrls().contains(origin)
                ? origin
                : properties.redirectBaseUrl();
    }

    /** L'adresse de retour : l'adresse de départ si elle est permise, sinon l'adresse par défaut. */
    private String redirectUri(OidcProvider provider, String redirectBase) {
        return redirectBaseFor(redirectBase) + "/api/v1/auth/oidc/" + provider.code() + "/callback";
    }

    private OidcProperties.Provider settingsOf(OidcProvider provider) {
        OidcProperties.Provider settings = configured.get(provider);
        if (settings == null) {
            throw new OidcFailure("fournisseur non configuré", null);
        }
        return settings;
    }
}
