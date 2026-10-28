package tn.esprit.floorlight.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import tn.esprit.floorlight.gateway.support.FakeIdentityProvider;
import tn.esprit.floorlight.gateway.support.IdleClosingUpstream;
import tn.esprit.floorlight.gateway.support.RedisTestContainer;

/**
 * Connexions inactives vers les services (constaté le 28/10/2026 : « 500 Server Error »,
 * {@code PrematureCloseException}). Le gateway gardait indéfiniment ses connexions inactives ;
 * uvicorn ferme les siennes au bout de son délai de maintien. Une requête envoyée sur une connexion
 * que le service fermait au même instant échouait en 500.
 *
 * <p>Ici, le faux service ferme toute connexion inactive depuis plus de 300 ms, et le gateway est
 * réglé pour jeter les siennes au bout de 200 ms : la seconde requête doit partir sur une nouvelle
 * connexion. En production, les mêmes valeurs relatives : 10 s pour le gateway, 15 s pour uvicorn.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewayIdleConnectionTest {

    private static final Duration UPSTREAM_KEEP_ALIVE = Duration.ofMillis(300);
    private static final Duration GATEWAY_MAX_IDLE_TIME = Duration.ofMillis(200);
    private static final Duration PAUSE_BETWEEN_REQUESTS = Duration.ofMillis(500);

    private static final IdleClosingUpstream MARKET_ENGINE = IdleClosingUpstream.start(UPSTREAM_KEEP_ALIVE);
    private static final FakeIdentityProvider IDENTITY_PROVIDER = FakeIdentityProvider.start();

    @LocalServerPort
    private int port;

    @DynamicPropertySource
    static void pointTheGatewayToAnUpstreamThatClosesIdleConnections(DynamicPropertyRegistry registry) {
        registry.add("MARKET_ENGINE_URL", MARKET_ENGINE::url);
        IDENTITY_PROVIDER.registerJwksUri(registry);
        RedisTestContainer.registerConnection(registry);
        registry.add(
                "spring.cloud.gateway.server.webflux.httpclient.pool.max-idle-time",
                () -> GATEWAY_MAX_IDLE_TIME.toMillis() + "ms");
    }

    @AfterAll
    static void stopTheFakeServices() {
        MARKET_ENGINE.close();
        IDENTITY_PROVIDER.stop();
    }

    @Test
    void aConnectionIdleLongerThanTheUpstreamKeepsItIsNeverReused() throws InterruptedException {
        WebTestClient client =
                WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();

        client.get().uri("/api/v1/market/health").exchange().expectStatus().isOk();
        Thread.sleep(PAUSE_BETWEEN_REQUESTS.toMillis());
        client.get().uri("/api/v1/market/health").exchange().expectStatus().isOk();

        assertThat(MARKET_ENGINE.requestsClosedWithoutResponse()).isZero();
        assertThat(MARKET_ENGINE.openedConnections()).isEqualTo(2);
    }
}
