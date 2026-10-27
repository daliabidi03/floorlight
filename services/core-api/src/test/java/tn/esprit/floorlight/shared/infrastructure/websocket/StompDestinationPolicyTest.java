package tn.esprit.floorlight.shared.infrastructure.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Liste fermée des abonnements permis (SEC-06). */
class StompDestinationPolicyTest {

    private static final Set<String> TRADER = Set.of("market:read", "order:place");
    private static final Set<String> NO_MARKET = Set.of("academy:learn");

    @ParameterizedTest
    @ValueSource(strings = {"/topic/quotes/KO", "/topic/quotes/UST-2035", "/topic/market-status"})
    void marketTopicsNeedTheMarketReadPermission(String destination) {
        assertThat(StompDestinationPolicy.refusalReason(destination, TRADER)).isEmpty();
        assertThat(StompDestinationPolicy.refusalReason(destination, NO_MARKET))
                .contains("Permission requise : market:read.");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/user/queue/orders", "/user/queue/jobs"})
    void personalQueuesAreOpenToAnyConnectedUser(String destination) {
        assertThat(StompDestinationPolicy.refusalReason(destination, NO_MARKET)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "/topic/quotes/ko",
                "/topic/quotes/KO/../../admin",
                "/topic/quotes/",
                "/topic/admin",
                "/queue/orders",
                "/user/queue/../topic",
                "/app/orders"
            })
    void anyOtherDestinationIsRefused(String destination) {
        assertThat(StompDestinationPolicy.refusalReason(destination, TRADER))
                .hasValueSatisfying(reason -> assertThat(reason).startsWith("Destination inconnue"));
    }

    @org.junit.jupiter.api.Test
    void aSubscriptionWithoutDestinationIsRefused() {
        assertThat(StompDestinationPolicy.refusalReason(null, TRADER)).contains("Destination absente.");
    }
}
