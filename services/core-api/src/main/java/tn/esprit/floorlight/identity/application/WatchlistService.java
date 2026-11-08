package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.WatchlistItem;
import tn.esprit.floorlight.identity.domain.Watchlists;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Ma liste de suivi (EXT-42, ADR-048 D1) : les instruments du catalogue que je suis, 50 au plus,
 * nommés par le catalogue. Ajouter ou retirer deux fois ne change rien.
 */
@Service
public class WatchlistService {

    private final Watchlists watchlists;
    private final InstrumentCatalogue catalogue;
    private final Clock clock;

    public WatchlistService(Watchlists watchlists, InstrumentCatalogue catalogue, Clock clock) {
        this.watchlists = watchlists;
        this.catalogue = catalogue;
        this.clock = clock;
    }

    /** Un instrument suivi ; `instrument` est vide s'il a quitté le catalogue depuis. */
    public record WatchedInstrument(String symbol, Optional<InstrumentTerms> instrument, Instant addedAt) {}

    @Transactional(readOnly = true)
    public List<WatchedInstrument> watchlistOf(UUID userId) {
        return watchlists.findAllOf(userId).stream()
                .map(item -> new WatchedInstrument(item.symbol(), catalogue.find(item.symbol()), item.addedAt()))
                .toList();
    }

    @Transactional
    public List<WatchedInstrument> add(UUID userId, String symbol) {
        if (catalogue.find(symbol).isEmpty()) {
            throw new BusinessException(
                    Kind.NOT_FOUND, "INSTRUMENT_NOT_FOUND", "Cet instrument n'est pas au catalogue.");
        }
        boolean isWatched = watchlists.findAllOf(userId).stream()
                .anyMatch(item -> item.symbol().equals(symbol));
        if (!isWatched && watchlists.count(userId) >= Watchlists.MAX_ITEMS) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "WATCHLIST_FULL",
                    "Votre liste de suivi compte déjà " + Watchlists.MAX_ITEMS
                            + " instruments : retirez-en un pour en ajouter un autre.");
        }
        watchlists.add(new WatchlistItem(userId, symbol, clock.instant()));
        return watchlistOf(userId);
    }

    @Transactional
    public List<WatchedInstrument> remove(UUID userId, String symbol) {
        watchlists.remove(userId, symbol);
        return watchlistOf(userId);
    }
}
