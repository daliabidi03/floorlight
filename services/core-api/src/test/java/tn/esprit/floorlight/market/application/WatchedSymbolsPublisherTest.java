package tn.esprit.floorlight.market.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.WatchedSymbolSource;
import tn.esprit.floorlight.market.domain.WatchedSymbolsStore;

/** Instruments regardés publiés pour market-engine (ADR-016 D10). */
class WatchedSymbolsPublisherTest {

    private static final Instant NOW = Instant.parse("2026-10-30T14:00:00Z");

    private record Publication(Set<String> symbols, Instant expiresAt, Instant now) {}

    @Test
    void theUnionOfEverySourceIsPublishedForTwoMinutes() {
        List<Publication> published = new ArrayList<>();
        WatchedSymbolsStore store =
                (symbols, expiresAt, now) -> published.add(new Publication(symbols, expiresAt, now));
        WatchedSymbolSource subscriptions = () -> Set.of("KO", "AIR");
        WatchedSymbolSource positions = () -> Set.of("KO", "MC");
        WatchedSymbolSource orders = Set::of;
        WatchedSymbolsPublisher publisher = new WatchedSymbolsPublisher(
                List.of(subscriptions, positions, orders), store, Clock.fixed(NOW, ZoneOffset.UTC));

        publisher.publish();

        assertThat(published)
                .containsExactly(
                        new Publication(Set.of("AIR", "KO", "MC"), Instant.parse("2026-10-30T14:02:00Z"), NOW));
    }
}
