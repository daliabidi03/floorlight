package tn.esprit.floorlight.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import reactor.netty.http.client.HttpClient;
import reactor.netty.transport.NameResolverProvider;
import tn.esprit.floorlight.gateway.support.FakeIdentityProvider;
import tn.esprit.floorlight.gateway.support.RedisTestContainer;
import tn.esprit.floorlight.gateway.web.UpstreamAddressConfiguration;

/**
 * Adresses des services : le client HTTP du gateway ne garde pas une réponse DNS plus de 5 s
 * (voir {@link UpstreamAddressConfiguration}). Sans réglage, Netty suit la durée de vie annoncée
 * par le DNS, 600 s pour Docker : c'est ce qui laissait le gateway en 503 après la recréation de
 * core-api le 28/10/2026, de 12:34 à 12:42 UTC.
 */
@SpringBootTest
class GatewayUpstreamAddressTest {

    /** Durée de vie des réponses du DNS intégré de Docker. */
    private static final Duration DOCKER_DNS_TIME_TO_LIVE = Duration.ofSeconds(600);

    private static final FakeIdentityProvider IDENTITY_PROVIDER = FakeIdentityProvider.start();

    @Autowired
    private HttpClient gatewayHttpClient;

    @DynamicPropertySource
    static void connectTheFakeServices(DynamicPropertyRegistry registry) {
        IDENTITY_PROVIDER.registerJwksUri(registry);
        RedisTestContainer.registerConnection(registry);
    }

    @AfterAll
    static void stopTheFakeServices() {
        IDENTITY_PROVIDER.stop();
    }

    @Test
    void aRecreatedServiceIsFoundAgainWithinSecondsNotAfterTheDockerTimeToLive() {
        NameResolverProvider resolver = gatewayHttpClient.configuration().getNameResolverProvider();

        assertThat(resolver).isNotNull();
        assertThat(resolver.cacheMaxTimeToLive())
                .isEqualTo(UpstreamAddressConfiguration.DNS_CACHE_MAX_TIME_TO_LIVE)
                .isLessThan(DOCKER_DNS_TIME_TO_LIVE);
    }

    @Test
    void withoutTheSettingNettyWouldKeepTheAddressAsLongAsTheDnsSays() {
        NameResolverProvider defaults =
                HttpClient.create().resolver(spec -> {}).configuration().getNameResolverProvider();

        assertThat(defaults.cacheMaxTimeToLive()).isGreaterThan(DOCKER_DNS_TIME_TO_LIVE);
    }
}
