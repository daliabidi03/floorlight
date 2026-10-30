package tn.esprit.floorlight.market.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.market.WatchedSymbolSource;
import tn.esprit.floorlight.market.domain.WatchedSymbolsStore;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Toutes les 30 secondes, publie pour market-engine les instruments regardés (ADR-016 D10) : la
 * réunion de chaque source (abonnements, positions ouvertes, ordres en attente). Chacun expire au
 * bout de 2 minutes : un instrument qu'on ne regarde plus repasse au rafraîchissement ordinaire,
 * même si core-api s'arrête.
 */
@Service
@Profile("!" + DemoReplayProfile.NAME)
public class WatchedSymbolsPublisher {

    static final Duration LIFETIME = Duration.ofMinutes(2);

    private final List<WatchedSymbolSource> sources;
    private final WatchedSymbolsStore store;
    private final Clock clock;

    public WatchedSymbolsPublisher(List<WatchedSymbolSource> sources, WatchedSymbolsStore store, Clock clock) {
        this.sources = List.copyOf(sources);
        this.store = store;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${floorlight.market.watched-symbols-interval:30s}")
    public void publish() {
        Set<String> symbols = new TreeSet<>();
        sources.forEach(source -> symbols.addAll(source.watchedSymbols()));
        Instant now = clock.instant();
        store.publish(symbols, now.plus(LIFETIME), now);
    }
}
