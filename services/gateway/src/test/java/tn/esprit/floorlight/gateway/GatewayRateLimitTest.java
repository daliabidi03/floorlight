package tn.esprit.floorlight.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import tn.esprit.floorlight.gateway.support.FakeIdentityProvider;
import tn.esprit.floorlight.gateway.support.FakeServices;
import tn.esprit.floorlight.gateway.support.RedisTestContainer;
import tn.esprit.floorlight.gateway.web.CorrelationIds;

/**
 * Rate limiting adossé à un vrai Redis (ADR-005 §6). Le quota d'authentification est celui de
 * production. Le quota « api » est réduit ici à une requête toutes les deux secondes, pour qu'un
 * dépassement se produise à coup sûr dès la deuxième requête.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "floorlight.rate-limit.api.replenish-rate=1",
            "floorlight.rate-limit.api.burst-capacity=2",
            "floorlight.rate-limit.api.requested-tokens=2"
        })
class GatewayRateLimitTest {

    private static final int LOGIN_ATTEMPTS_PER_MINUTE = 30;
    private static final Duration ACCESS_LOG_DELAY = Duration.ofSeconds(5);

    private static final FakeServices SERVICES = FakeServices.start();
    private static final FakeIdentityProvider IDENTITY_PROVIDER = FakeIdentityProvider.start();

    private final Logger accessLogger = (Logger) LoggerFactory.getLogger("floorlight.access");
    private final ListAppender<ILoggingEvent> accessLog = new ListAppender<>();

    @LocalServerPort
    private int port;

    private int forgedAddressCount;

    @DynamicPropertySource
    static void pointTheGatewayToTheFakes(DynamicPropertyRegistry registry) {
        SERVICES.registerRoutes(registry);
        IDENTITY_PROVIDER.registerJwksUri(registry);
        RedisTestContainer.registerConnection(registry);
    }

    @AfterAll
    static void stopTheFakes() {
        SERVICES.stop();
        IDENTITY_PROVIDER.stop();
    }

    @BeforeEach
    void captureAccessLog() {
        accessLog.start();
        accessLogger.addAppender(accessLog);
    }

    @AfterEach
    void releaseAccessLog() {
        accessLogger.detachAppender(accessLog);
    }

    /**
     * Les lignes du journal d'accès, copiées sous le verrou de l'appender : les fils du serveur y
     * écrivent pendant que le test les lit (logback écrit en tenant ce verrou).
     */
    private List<ILoggingEvent> accessLines() {
        synchronized (accessLog) {
            return List.copyOf(accessLog.list);
        }
    }

    private WebTestClient client() {
        return WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }

    /**
     * Comme derrière Nginx : l'adresse réelle est la dernière de X-Forwarded-For. Le début de l'en-tête
     * est écrit par le client, il change ici à chaque essai sans l'aider à contourner le quota.
     */
    private WebTestClient.ResponseSpec loginFrom(String clientAddress) {
        forgedAddressCount++;
        String forgedAddress = "198.51.100." + forgedAddressCount;
        return client().post()
                .uri("/api/v1/auth/login")
                .header("X-Forwarded-For", forgedAddress + ", " + clientAddress)
                .exchange();
    }

    private WebTestClient.ResponseSpec getAs(String token, String path) {
        return client().get()
                .uri(path)
                .headers(headers -> headers.setBearerAuth(token))
                .exchange();
    }

    @Test
    void theThirtyFirstLoginAttemptInAMinuteFromTheSameAddressIsRejected() {
        String clientAddress = "203.0.113.10";
        for (int attempt = 1; attempt <= LOGIN_ATTEMPTS_PER_MINUTE; attempt++) {
            loginFrom(clientAddress).expectStatus().isOk();
        }

        loginFrom(clientAddress)
                .expectStatus()
                .isEqualTo(429)
                .expectHeader()
                .contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .expectHeader()
                .valueEquals(HttpHeaders.RETRY_AFTER, "2")
                .expectHeader()
                .exists(CorrelationIds.HEADER)
                .expectHeader()
                .valueEquals("X-Frame-Options", "DENY")
                .expectBody()
                .jsonPath("$.type")
                .isEqualTo("about:blank")
                .jsonPath("$.title")
                .isEqualTo("Trop de requêtes")
                .jsonPath("$.status")
                .isEqualTo(429)
                .jsonPath("$.detail")
                .isEqualTo("Trop de requêtes. Réessayez dans un instant.")
                .jsonPath("$.code")
                .isEqualTo("RATE_LIMITED");

        // La ligne du refus est écrite à la fin de l'échange, parfois juste après la réponse
        await().atMost(ACCESS_LOG_DELAY)
                .untilAsserted(() -> assertThat(accessLines())
                        .anySatisfy(line -> assertThat(line.getKeyValuePairs()).anySatisfy(pair -> {
                            assertThat(pair.key).isEqualTo("status");
                            assertThat(pair.value).isEqualTo(429);
                        })));
    }

    /** Renouveler sa session ne doit pas consommer le quota de connexion (une recharge de page = un appel). */
    @Test
    void refreshingTheSessionDoesNotUseTheLoginQuota() {
        String clientAddress = "203.0.113.30";
        for (int attempt = 1; attempt <= LOGIN_ATTEMPTS_PER_MINUTE; attempt++) {
            loginFrom(clientAddress).expectStatus().isOk();
        }
        loginFrom(clientAddress).expectStatus().isEqualTo(429);

        client().post()
                .uri("/api/v1/auth/refresh")
                .header("X-Forwarded-For", clientAddress)
                .exchange()
                .expectStatus()
                .isOk();
    }

    /**
     * La connexion sociale (ADR-051) : son départ écrit une demande, son retour appelle le fournisseur
     * et peut envoyer un e-mail, le changement d'adresse vérifie le mot de passe. Même quota strict.
     */
    @Test
    void socialSignInAndEmailChangeShareTheLoginQuota() {
        String clientAddress = "203.0.113.40";
        for (int attempt = 1; attempt <= LOGIN_ATTEMPTS_PER_MINUTE; attempt++) {
            loginFrom(clientAddress).expectStatus().isOk();
        }

        client().post()
                .uri("/api/v1/auth/oidc/google/start")
                .header("X-Forwarded-For", clientAddress)
                .exchange()
                .expectStatus()
                .isEqualTo(429);
        client().get()
                .uri("/api/v1/auth/oidc/google/callback?code=abc&state=def")
                .header("X-Forwarded-For", clientAddress)
                .exchange()
                .expectStatus()
                .isEqualTo(429);
        client().post()
                .uri("/api/v1/me/email-change")
                .header("X-Forwarded-For", clientAddress)
                .headers(headers -> headers.setBearerAuth(IDENTITY_PROVIDER.accessToken("carol-" + UUID.randomUUID())))
                .exchange()
                .expectStatus()
                .isEqualTo(429);
    }

    @Test
    void anotherAddressKeepsItsOwnLoginQuota() {
        String blockedAddress = "203.0.113.20";
        for (int attempt = 1; attempt <= LOGIN_ATTEMPTS_PER_MINUTE; attempt++) {
            loginFrom(blockedAddress).expectStatus().isOk();
        }
        loginFrom(blockedAddress).expectStatus().isEqualTo(429);

        loginFrom("203.0.113.21").expectStatus().isOk();
    }

    @Test
    void eachUserHasOneQuotaSharedByAllServices() {
        String alice = IDENTITY_PROVIDER.accessToken("alice-" + UUID.randomUUID());
        String bob = IDENTITY_PROVIDER.accessToken("bob-" + UUID.randomUUID());

        getAs(alice, "/api/v1/market/quotes").expectStatus().isOk();
        getAs(alice, "/api/v1/orders")
                .expectStatus()
                .isEqualTo(429)
                .expectHeader()
                .valueEquals(HttpHeaders.RETRY_AFTER, "2");

        getAs(bob, "/api/v1/orders").expectStatus().isOk();
    }
}
