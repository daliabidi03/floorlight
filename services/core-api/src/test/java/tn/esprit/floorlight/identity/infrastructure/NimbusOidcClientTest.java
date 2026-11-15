package tn.esprit.floorlight.identity.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.identity.domain.OidcClient.OidcFailure;
import tn.esprit.floorlight.identity.domain.OidcIdentity;
import tn.esprit.floorlight.identity.domain.OidcProvider;

/**
 * Le client OIDC face à un petit fournisseur en mémoire (jetons et clés publiés) : le jeton
 * d'identité n'est accepté qu'avec la bonne signature, le bon émetteur, la bonne audience, une
 * date valable et le bon {@code nonce}.
 */
class NimbusOidcClientTest {

    private static final String CLIENT = "floorlight-test";
    private static final String NONCE = "nonce-de-test";

    private HttpServer server;
    private RSAKey signingKey;
    private final AtomicReference<String> idToken = new AtomicReference<>();
    private final AtomicReference<String> lastTokenRequest = new AtomicReference<>();
    private final AtomicReference<String> lastTokenAuthorization = new AtomicReference<>();
    private final AtomicReference<String> lastProfileAuthorization = new AtomicReference<>();
    private String issuer;
    private NimbusOidcClient client;

    @BeforeEach
    void startProvider() throws IOException, JOSEException {
        signingKey = new RSAKeyGenerator(2048).keyID("cle-1").generate();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/jwks", exchange -> answer(exchange, new JWKSet(signingKey.toPublicJWK()).toString()));
        server.createContext("/token", exchange -> {
            lastTokenRequest.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            answer(exchange, "{\"id_token\":\"" + idToken.get() + "\",\"token_type\":\"Bearer\"}");
        });
        // Un fournisseur OAuth 2.0 (Facebook, X) : un jeton d'accès, puis le profil lu avec lui
        server.createContext("/oauth2/token", exchange -> {
            lastTokenRequest.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            lastTokenAuthorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            answer(exchange, "{\"access_token\":\"jeton-d-acces\",\"token_type\":\"bearer\"}");
        });
        server.createContext("/facebook/me", exchange -> {
            lastProfileAuthorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            answer(exchange, "{\"id\":\"fb-1\",\"name\":\"Joueur Facebook\",\"email\":\"fb@exemple.test\"}");
        });
        server.createContext(
                "/x/me",
                exchange ->
                        answer(exchange, "{\"data\":{\"id\":\"x-1\",\"name\":\"Joueur X\",\"username\":\"joueurx\"}}"));
        server.start();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        issuer = base;
        OidcProperties.Provider test = new OidcProperties.Provider(
                CLIENT,
                "secret",
                issuer,
                base + "/authorize",
                base + "/token",
                base + "/jwks",
                null,
                null,
                null,
                null,
                null);
        OidcProperties.Provider facebook = profileProvider(base, "/facebook/me", "public_profile,email");
        OidcProperties.Provider x = profileProvider(base, "/x/me", "users.read tweet.read");
        OidcProperties.Provider microsoft = new OidcProperties.Provider(
                CLIENT,
                "secret",
                "https://login.microsoftonline.com/{tenantid}/v2.0",
                base + "/authorize",
                base + "/token",
                base + "/jwks",
                null,
                null,
                null,
                null,
                null);
        client = new NimbusOidcClient(
                new OidcProperties(
                        "https://localhost:5443",
                        List.of(" https://tunnel.floorlight.test/ "),
                        Map.of("test", test, "microsoft", microsoft, "facebook", facebook, "x", x)),
                Clock.fixed(Instant.parse("2026-11-09T10:00:00Z"), ZoneOffset.UTC));
    }

    private static OidcProperties.Provider profileProvider(String base, String profilePath, String scopes) {
        return new OidcProperties.Provider(
                CLIENT,
                "secret",
                null,
                base + "/oauth2/authorize",
                base + "/oauth2/token",
                null,
                null,
                null,
                null,
                base + profilePath,
                scopes);
    }

    @AfterEach
    void stopProvider() {
        server.stop(0);
    }

    private static void answer(com.sun.net.httpserver.HttpExchange exchange, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private JWTClaimsSet.Builder validClaims() {
        Instant now = Instant.now();
        return new JWTClaimsSet.Builder()
                .issuer(issuer)
                .subject("sujet-123")
                .audience(CLIENT)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("nonce", NONCE)
                .claim("email", "joueur@exemple.test")
                .claim("email_verified", true)
                .claim("name", "Joueur");
    }

    private void issue(JWTClaimsSet claims, RSAKey key) throws JOSEException {
        SignedJWT jwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims);
        jwt.sign(new RSASSASigner(key));
        idToken.set(jwt.serialize());
    }

    @Test
    void aValidIdentityTokenGivesTheIdentityAndThePkceVerifierIsSent() throws JOSEException {
        issue(validClaims().build(), signingKey);

        OidcIdentity identity = client.identify(OidcProvider.TEST, "le-code", "le-verificateur", NONCE);

        assertThat(identity.subject()).isEqualTo("sujet-123");
        assertThat(identity.email()).isEqualTo("joueur@exemple.test");
        assertThat(identity.isEmailVerified()).isTrue();
        assertThat(lastTokenRequest.get())
                .contains("code_verifier=le-verificateur")
                .contains("grant_type=authorization_code")
                .contains("redirect_uri=https%3A%2F%2Flocalhost%3A5443%2Fapi%2Fv1%2Fauth%2Foidc%2Ftest%2Fcallback");
    }

    @Test
    void aWrongNonceAudienceIssuerDateOrSignatureIsRefused() throws JOSEException {
        List<JWTClaimsSet> forged = List.of(
                validClaims().claim("nonce", "autre").build(),
                validClaims().audience("un-autre-client").build(),
                validClaims().issuer("https://imposteur.test").build(),
                validClaims()
                        .expirationTime(Date.from(Instant.now().minusSeconds(600)))
                        .build());
        for (JWTClaimsSet claims : forged) {
            issue(claims, signingKey);
            assertThatThrownBy(() -> client.identify(OidcProvider.TEST, "code", "verificateur", NONCE))
                    .isInstanceOf(OidcFailure.class);
        }
        issue(validClaims().build(), new RSAKeyGenerator(2048).keyID("cle-1").generate());
        assertThatThrownBy(() -> client.identify(OidcProvider.TEST, "code", "verificateur", NONCE))
                .isInstanceOf(OidcFailure.class);
    }

    @Test
    void microsoftAcceptsItsTenantIssuerButNeverVouchesForTheAddress() throws JOSEException {
        String tenant = "9188040d-6c67-4c5b-b112-36a304b66dad";
        issue(
                validClaims()
                        .issuer("https://login.microsoftonline.com/" + tenant + "/v2.0")
                        .claim("tid", tenant)
                        .build(),
                signingKey);

        OidcIdentity identity = client.identify(OidcProvider.MICROSOFT, "code", "verificateur", NONCE);

        assertThat(identity.isEmailVerified()).isFalse();
        issue(
                validClaims()
                        .issuer("https://login.microsoftonline.com/" + tenant + "/v2.0")
                        .claim("tid", "00000000-0000-0000-0000-000000000000")
                        .build(),
                signingKey);
        assertThatThrownBy(() -> client.identify(OidcProvider.MICROSOFT, "code", "verificateur", NONCE))
                .isInstanceOf(OidcFailure.class);
    }

    @Test
    void theAuthorizationAddressAsksForACodeWithPkceAndOnlyConfiguredProvidersExist() {
        String url = client.authorizationUrl(OidcProvider.TEST, "etat", NONCE, "defi");

        assertThat(url)
                .contains("response_type=code")
                .contains("code_challenge=defi")
                .contains("code_challenge_method=S256")
                .contains("state=etat")
                .contains("nonce=" + NONCE)
                .doesNotContain("response_mode");
        assertThat(client.configured())
                .containsExactlyInAnyOrder(
                        OidcProvider.TEST, OidcProvider.MICROSOFT, OidcProvider.FACEBOOK, OidcProvider.X);
        assertThatThrownBy(() -> client.authorizationUrl(OidcProvider.GOOGLE, "etat", NONCE, "defi"))
                .isInstanceOf(OidcFailure.class);
    }

    @Test
    void facebookGivesItsProfileWithTheAccessTokenAndItsAddressIsNeverTakenAsVerified() {
        OidcIdentity identity = client.identify(OidcProvider.FACEBOOK, "le-code", "le-verificateur", null);

        assertThat(identity.subject()).isEqualTo("fb-1");
        assertThat(identity.name()).isEqualTo("Joueur Facebook");
        assertThat(identity.email()).isEqualTo("fb@exemple.test");
        assertThat(identity.isEmailVerified()).isFalse();
        assertThat(lastProfileAuthorization.get()).isEqualTo("Bearer jeton-d-acces");
        // Code + PKCE, et le client authentifié en HTTP Basic (exigé par X)
        assertThat(lastTokenRequest.get())
                .contains("code_verifier=le-verificateur")
                .contains("redirect_uri=https%3A%2F%2Flocalhost%3A5443%2Fapi%2Fv1%2Fauth%2Foidc%2Ffacebook%2Fcallback");
        assertThat(lastTokenAuthorization.get())
                .isEqualTo("Basic "
                        + Base64.getEncoder().encodeToString((CLIENT + ":secret").getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void xGivesNoAddressItsIdentityIsReadUnderData() {
        OidcIdentity identity = client.identify(OidcProvider.X, "le-code", "le-verificateur", null);

        assertThat(identity.subject()).isEqualTo("x-1");
        assertThat(identity.name()).isEqualTo("Joueur X");
        assertThat(identity.email()).isNull();
        assertThat(identity.isEmailVerified()).isFalse();
    }

    @Test
    void anOauthAddressAsksForPkceAndItsOwnScopesWithoutNonce() {
        String url = client.authorizationUrl(OidcProvider.X, "etat", NONCE, "defi");

        assertThat(url)
                .contains("code_challenge=defi")
                .contains("code_challenge_method=S256")
                .contains("scope=users.read%20tweet.read")
                .doesNotContain("nonce=");
    }

    @Test
    void aProfileWithoutIdentifierIsRefused() {
        assertThatThrownBy(() -> NimbusOidcClient.profileIdentity(OidcProvider.FACEBOOK, Map.of("name", "Sans id")))
                .isInstanceOf(OidcFailure.class);
    }

    @Test
    void appleIsSignedWithTheTeamKeyForFiveMinutes() throws Exception {
        ECKey teamKey = new ECKeyGenerator(Curve.P_256).generate();
        String pem = "-----BEGIN PRIVATE KEY-----\\n"
                + Base64.getEncoder().encodeToString(teamKey.toECPrivateKey().getEncoded())
                + "\\n-----END PRIVATE KEY-----";
        Instant now = Instant.parse("2026-11-09T10:00:00Z");

        SignedJWT secret = SignedJWT.parse(AppleClientSecret.create("EQUIPE1234", "tn.floorlight", "CLE1", pem, now));

        assertThat(secret.verify(new ECDSAVerifier(teamKey.toECPublicKey()))).isTrue();
        assertThat(secret.getHeader().getKeyID()).isEqualTo("CLE1");
        assertThat(secret.getJWTClaimsSet().getIssuer()).isEqualTo("EQUIPE1234");
        assertThat(secret.getJWTClaimsSet().getSubject()).isEqualTo("tn.floorlight");
        assertThat(secret.getJWTClaimsSet().getAudience()).containsExactly(AppleClientSecret.AUDIENCE);
        assertThat(secret.getJWTClaimsSet().getExpirationTime().toInstant()).isEqualTo(now.plusSeconds(300));
    }

    @Test
    void aPermittedTunnelGetsItsOwnReturnAddressAndAnyOtherOriginTheDefaultOne() {
        assertThat(client.redirectBaseFor("https://tunnel.floorlight.test"))
                .isEqualTo("https://tunnel.floorlight.test");
        assertThat(client.redirectBaseFor("https://intrus.example")).isEqualTo("https://localhost:5443");
        assertThat(client.redirectBaseFor(null)).isEqualTo("https://localhost:5443");

        String fromTunnel =
                client.authorizationUrl(OidcProvider.TEST, "etat", NONCE, "defi", "https://tunnel.floorlight.test");
        String fromElsewhere =
                client.authorizationUrl(OidcProvider.TEST, "etat", NONCE, "defi", "https://intrus.example");

        assertThat(URLDecoder.decode(fromTunnel, StandardCharsets.UTF_8))
                .contains("redirect_uri=https://tunnel.floorlight.test/api/v1/auth/oidc/test/callback");
        assertThat(URLDecoder.decode(fromElsewhere, StandardCharsets.UTF_8))
                .contains("redirect_uri=https://localhost:5443/api/v1/auth/oidc/test/callback");
    }
}
