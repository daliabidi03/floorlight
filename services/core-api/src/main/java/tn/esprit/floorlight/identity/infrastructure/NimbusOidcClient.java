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
 * Le flux code + PKCE chez un fournisseur OpenID Connect (ADR-051 D1) : adresse d'autorisation,
 * échange du code, puis vérification du jeton d'identité par Nimbus (signature par les clés publiées
 * du fournisseur, émetteur, audience, expiration, {@code nonce}).
 */
@Component
class NimbusOidcClient implements OidcClient {

    private static final String SCOPES = "openid email profile";
    private static final String TENANT_PLACEHOLDER = "{tenantid}";
    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final Set<String> REQUIRED_CLAIMS = Set.of("sub", "iat", "exp");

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
            if (settings != null && settings.isConfigured(provider == OidcProvider.APPLE)) {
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
    public String authorizationUrl(OidcProvider provider, String state, String nonce, String codeChallenge) {
        OidcProperties.Provider settings = settingsOf(provider);
        UriComponentsBuilder url = UriComponentsBuilder.fromUriString(settings.authorizationUri())
                .queryParam("response_type", "code")
                .queryParam("client_id", settings.clientId())
                .queryParam("redirect_uri", redirectUri(provider))
                .queryParam("scope", SCOPES)
                .queryParam("state", state)
                .queryParam("nonce", nonce)
                .queryParam("code_challenge", codeChallenge)
                .queryParam("code_challenge_method", "S256");
        if (provider == OidcProvider.APPLE) {
            // Apple ne rend l'adresse et le nom qu'en réponse POST (form_post)
            url.queryParam("response_mode", "form_post");
        }
        return url.encode().build().toUriString();
    }

    @Override
    public OidcIdentity identify(OidcProvider provider, String code, String codeVerifier, String nonce) {
        OidcProperties.Provider settings = settingsOf(provider);
        String idToken = exchange(provider, settings, code, codeVerifier);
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

    private String exchange(OidcProvider provider, OidcProperties.Provider settings, String code, String codeVerifier) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("code", code);
        form.add("redirect_uri", redirectUri(provider));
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
            TokenResponse response = http.post()
                    .uri(settings.tokenUri())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(TokenResponse.class);
            if (response == null || response.idToken() == null) {
                throw new OidcFailure("aucun jeton d'identité", null);
            }
            return response.idToken();
        } catch (RestClientException failure) {
            throw new OidcFailure("échange du code refusé", failure);
        }
    }

    /** La réponse du fournisseur : seul le jeton d'identité sert (le jeton d'accès n'est pas gardé). */
    record TokenResponse(@JsonProperty("id_token") String idToken) {}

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

    private String redirectUri(OidcProvider provider) {
        return properties.redirectBaseUrl() + "/api/v1/auth/oidc/" + provider.code() + "/callback";
    }

    private OidcProperties.Provider settingsOf(OidcProvider provider) {
        OidcProperties.Provider settings = configured.get(provider);
        if (settings == null) {
            throw new OidcFailure("fournisseur non configuré", null);
        }
        return settings;
    }
}
