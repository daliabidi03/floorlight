package tn.esprit.floorlight.identity.application;

import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.Watchlists;
import tn.esprit.floorlight.shared.PersonalDataSection;

/** Section « liste de suivi » de l'export des données personnelles (SEC-05, EXT-42). */
@Component
class WatchlistPersonalData implements PersonalDataSection {

    private final Watchlists watchlists;

    WatchlistPersonalData(Watchlists watchlists) {
        this.watchlists = watchlists;
    }

    @Override
    public String name() {
        return "listeDeSuivi";
    }

    @Override
    @Transactional(readOnly = true)
    public Object exportFor(UUID userId) {
        return watchlists.findAllOf(userId).stream()
                .map(item -> Map.of(
                        "symbol", item.symbol(), "addedAt", item.addedAt().toString()))
                .toList();
    }
}
