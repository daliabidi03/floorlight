package tn.esprit.floorlight.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;
import static tn.esprit.floorlight.gateway.support.FakeIdentityProvider.claimsExpiredSince;
import static tn.esprit.floorlight.gateway.support.FakeIdentityProvider.validClaims;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.util.Base64URL;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import org.springframework.web.reactive.socket.WebSocketMessage;
import org.springframework.web.reactive.socket.client.ReactorNettyWebSocketClient;
import tn.esprit.floorlight.gateway.support.FakeIdentityProvider;
import tn.esprit.floorlight.gateway.support.FakeServices;
import tn.esprit.floorlight.gateway.support.RedisTestContainer;
import tn.esprit.floorlight.gateway.web.CorrelationIds;

/**
 * Vérification du jeton d'accès par le gateway (SEC-01, SEC-06, ADR-005 §6) : jetons signés dans le
 * test avec une clé EC P-256 dont la partie publique est servie par un faux JWKS.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewaySecurityTest {

    private static final String ALLOWED_ORIGIN = "http://localhost:5173";
    private static final String PROTECTED_PATH = "/api/v1/orders";
    private static final Duration WEBSOCKET_TIMEOUT = Duration.ofSeconds(10);

    private static final FakeServices SERVICES = FakeServices.start();
    private static final FakeIdentityProvider IDENTITY_PROVIDER = FakeIdentityProvider.start();

    @LocalServerPort
    private int port;

    @DynamicPropertySource
    static void pointTheGatewayToTheFakes(DynamicPropertyRegistry registry) {
        SERVICES.registerRoutes(registry);
        IDENTITY_PROVIDER.registerJwksUri(registry);
        RedisTestContainer.registerConnection(registry);
        registry.add("CORS_ALLOWED_ORIGINS", () -> ALLOWED_ORIGIN);
    }

    @AfterAll
    static void stopTheFakes() {
        SERVICES.stop();
        IDENTITY_PROVIDER.stop();
    }

    @BeforeEach
    void forgetPreviousRequests() {
        SERVICES.forgetReceivedPaths();
    }

    private WebTestClient client() {
        return WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }

    private static String newUserId() {
        return UUID.randomUUID().toString();
    }

    private WebTestClient.ResponseSpec getWithToken(String path, String token) {
        return client().get()
                .uri(path)
                .headers(headers -> headers.setBearerAuth(token))
                .exchange();
    }

    @Test
    void requestWithoutTokenIsRejectedWithAProblemDetails() {
        client().get()
                .uri(PROTECTED_PATH)
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .exchange()
                .expectStatus()
                .isUnauthorized()
                .expectHeader()
                .contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .expectHeader()
                .valueEquals(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
                .expectHeader()
                .exists(CorrelationIds.HEADER)
                .expectHeader()
                .valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED_ORIGIN)
                .expectHeader()
                .valueEquals("X-Content-Type-Options", "nosniff")
                .expectHeader()
                .valueEquals("X-Frame-Options", "DENY")
                .expectBody()
                .jsonPath("$.type")
                .isEqualTo("about:blank")
                .jsonPath("$.title")
                .isEqualTo("Non authentifié")
                .jsonPath("$.status")
                .isEqualTo(401)
                .jsonPath("$.detail")
                .isEqualTo("Jeton d'accès absent, expiré ou invalide. Reconnectez-vous.")
                .jsonPath("$.code")
                .isEqualTo("UNAUTHENTICATED");

        assertThat(SERVICES.receivedPaths()).isEmpty();
    }

    @Test
    void requestWithAnotherAuthenticationSchemeIsRejected() {
        client().get()
                .uri(PROTECTED_PATH)
                .headers(headers -> headers.setBasicAuth("trader", "mot-de-passe"))
                .exchange()
                .expectStatus()
                .isUnauthorized();
    }

    static Stream<Arguments> rejectedTokens() {
        String userId = newUserId();
        Instant now = Instant.now();
        String validToken = IDENTITY_PROVIDER.accessToken(userId);
        return Stream.of(
                arguments(
                        "expiré depuis une minute (au-delà des 30 s de tolérance)",
                        IDENTITY_PROVIDER.sign(claimsExpiredSince(userId, Duration.ofMinutes(1))
                                .build())),
                arguments(
                        "pas encore valide (nbf dans une minute)",
                        IDENTITY_PROVIDER.sign(validClaims(userId)
                                .notBeforeTime(Date.from(now.plusSeconds(60)))
                                .build())),
                arguments(
                        "sans date d'expiration",
                        IDENTITY_PROVIDER.sign(
                                validClaims(userId).expirationTime(null).build())),
                arguments(
                        "signé par une autre clé portant le même kid",
                        FakeIdentityProvider.signWith(
                                FakeIdentityProvider.newSigningKey(
                                        IDENTITY_PROVIDER.signingKey().getKeyID()),
                                validClaims(userId).build())),
                arguments(
                        "signé par une clé inconnue",
                        FakeIdentityProvider.signWith(
                                FakeIdentityProvider.newSigningKey(),
                                validClaims(userId).build())),
                arguments(
                        "mauvais émetteur",
                        IDENTITY_PROVIDER.sign(
                                validClaims(userId).issuer("un-autre-emetteur").build())),
                arguments(
                        "mauvaise audience",
                        IDENTITY_PROVIDER.sign(validClaims(userId)
                                .audience("une-autre-application")
                                .build())),
                arguments(
                        "non signé (alg: none)",
                        new PlainJWT(validClaims(userId).build()).serialize()),
                arguments("contenu modifié après signature", withAnotherPayload(validToken)),
                arguments(
                        "signé en HS256 au lieu d'ES256",
                        signedWithASharedSecret(validClaims(userId).build())),
                arguments("illisible", "pas-un-jwt"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("rejectedTokens")
    void rejectsAnInvalidToken(String reason, String token) {
        getWithToken(PROTECTED_PATH, token)
                .expectStatus()
                .isUnauthorized()
                .expectHeader()
                .contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .expectBody()
                .jsonPath("$.code")
                .isEqualTo("UNAUTHENTICATED");

        assertThat(SERVICES.receivedPaths()).isEmpty();
    }

    @Test
    void toleratesThirtySecondsOfClockSkew() {
        String expiredTenSecondsAgo = IDENTITY_PROVIDER.sign(
                claimsExpiredSince(newUserId(), Duration.ofSeconds(10)).build());

        getWithToken(PROTECTED_PATH, expiredTenSecondsAgo).expectStatus().isOk();
    }

    @ParameterizedTest
    @CsvSource({
        "/api/v1/market/quotes, market-engine",
        "/api/v1/ai/predictions, ai-service",
        "/api/v1/risk-lab/stress-tests, risk-lab",
        "/api/v1/orders, core-api"
    })
    void aValidTokenReachesTheServiceWithTheAuthorizationHeaderUnchanged(String path, String expectedService) {
        String token = IDENTITY_PROVIDER.accessToken(newUserId());

        getWithToken(path, token)
                .expectStatus()
                .isOk()
                .expectBody()
                .jsonPath("$.service")
                .isEqualTo(expectedService)
                .jsonPath("$.authorization")
                .isEqualTo("Bearer " + token);
    }

    @ParameterizedTest
    @CsvSource({
        "/api/v1/auth/login, core-api",
        "/api/v1/health, core-api",
        "/api/v1/platform/info, core-api",
        "/api/v1/glossary, core-api",
        "/api/v1/public/risk-preview, core-api",
        "/api/v1/market/health, market-engine",
        "/api/v1/market/public/places, market-engine",
        "/api/v1/market/public/demo/price-path, market-engine",
        "/api/v1/ai/health, ai-service",
        "/api/v1/risk-lab/health, risk-lab"
    })
    void publicRoutesAnswerWithoutToken(String path, String expectedService) {
        client().get()
                .uri(path)
                .exchange()
                .expectStatus()
                .isOk()
                .expectBody()
                .jsonPath("$.service")
                .isEqualTo(expectedService);
    }

    /** La carte publique (EXT-11) n'ouvre que ses places : les chemins voisins demandent un jeton. */
    @ParameterizedTest
    @CsvSource({"/api/v1/market/markets", "/api/v1/market/publication", "/api/v1/market/instruments"})
    void onlyThePublicPlacesOfTheMarketEngineAnswerWithoutToken(String path) {
        client().get().uri(path).exchange().expectStatus().isUnauthorized();

        assertThat(SERVICES.receivedPaths()).doesNotContain(path);
    }

    /** Cas réel : le navigateur appelle /auth/refresh parce que son jeton d'accès a expiré. */
    @ParameterizedTest
    @CsvSource({"/api/v1/auth/refresh", "/api/v1/health"})
    void anExpiredTokenDoesNotBlockAPublicRoute(String path) {
        String expiredToken = IDENTITY_PROVIDER.sign(
                claimsExpiredSince(newUserId(), Duration.ofHours(1)).build());

        client().post()
                .uri(path)
                .headers(headers -> headers.setBearerAuth(expiredToken))
                .exchange()
                .expectStatus()
                .isOk()
                .expectBody()
                .jsonPath("$.service")
                .isEqualTo("core-api")
                .jsonPath("$.authorization")
                .isEqualTo("Bearer " + expiredToken);
    }

    @Test
    void webSocketHandshakeNeedsNoToken() {
        AtomicReference<String> greeting = new AtomicReference<>();

        new ReactorNettyWebSocketClient()
                .execute(
                        URI.create("ws://localhost:" + port + "/ws"),
                        session -> session.receive()
                                .take(1)
                                .map(WebSocketMessage::getPayloadAsText)
                                .doOnNext(greeting::set)
                                .then())
                .block(WEBSOCKET_TIMEOUT);

        assertThat(greeting.get()).isEqualTo(FakeServices.WEBSOCKET_GREETING);
    }

    @Test
    void corsPreflightOfAProtectedRouteNeedsNoToken() {
        client().method(HttpMethod.OPTIONS)
                .uri(PROTECTED_PATH)
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization, Idempotency-Key")
                .exchange()
                .expectStatus()
                .isOk()
                .expectHeader()
                .valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED_ORIGIN);
    }

    @Test
    void internalRoutesAreNotReachableEvenWithAValidToken() {
        getWithToken("/internal/v1/auth/jwks", IDENTITY_PROVIDER.accessToken(newUserId()))
                .expectStatus()
                .isNotFound();

        assertThat(SERVICES.receivedPaths()).isEmpty();
    }

    /** Un chemin public suivi de « .. » ne doit pas ouvrir une route protégée. */
    @Test
    void refusesPathsThatClimbOutOfAPublicRoute() {
        client().get().uri("/api/v1/auth/../orders").exchange().expectStatus().isBadRequest();

        assertThat(SERVICES.receivedPaths()).isEmpty();
    }

    @Test
    void readsThePublicKeysOnceAndKeepsThemInCache() {
        getWithToken(PROTECTED_PATH, IDENTITY_PROVIDER.accessToken(newUserId()))
                .expectStatus()
                .isOk();
        int readsBefore = IDENTITY_PROVIDER.jwksRequestCount();

        getWithToken(PROTECTED_PATH, IDENTITY_PROVIDER.accessToken(newUserId()))
                .expectStatus()
                .isOk();
        getWithToken("/api/v1/market/quotes", IDENTITY_PROVIDER.accessToken(newUserId()))
                .expectStatus()
                .isOk();

        assertThat(IDENTITY_PROVIDER.jwksRequestCount()).isEqualTo(readsBefore);
    }

    @Test
    void readsThePublicKeysAgainWhenCoreApiSignsWithANewKey() {
        getWithToken(PROTECTED_PATH, IDENTITY_PROVIDER.accessToken(newUserId()))
                .expectStatus()
                .isOk();

        IDENTITY_PROVIDER.rotateSigningKey();

        getWithToken(PROTECTED_PATH, IDENTITY_PROVIDER.accessToken(newUserId()))
                .expectStatus()
                .isOk();
    }

    /** Même en-tête et même signature, mais un autre contenu : la signature ne correspond plus. */
    private static String withAnotherPayload(String token) {
        String[] parts = token.split("\\.");
        JWTClaimsSet otherClaims = validClaims("un-autre-utilisateur").build();
        String otherPayload = Base64URL.encode(otherClaims.toString()).toString();
        return parts[0] + "." + otherPayload + "." + parts[2];
    }

    /** Attaque classique : un algorithme symétrique au lieu de la signature ES256 attendue. */
    private static String signedWithASharedSecret(JWTClaimsSet claims) {
        SignedJWT token = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        try {
            token.sign(new MACSigner("un-secret-partagé-de-plus-de-32-octets".getBytes(StandardCharsets.UTF_8)));
        } catch (JOSEException error) {
            throw new IllegalStateException("Signature HS256 du jeton de test impossible", error);
        }
        return token.serialize();
    }
}
