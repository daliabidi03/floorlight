package tn.esprit.floorlight.market.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.domain.LatestQuotes;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Au démarrage, les dernières cotations conservées par market-engine remplissent le cache. Pas
 * dans le rejeu des clients de démonstration (ADR-017) : les cours d'aujourd'hui y seraient plus
 * récents que tous les cours rejoués, qui seraient alors écartés.
 */
@Component
@Profile("!" + DemoReplayProfile.NAME)
class LatestQuotesRestore {

    private static final Logger LOGGER = LoggerFactory.getLogger(LatestQuotesRestore.class);

    private final QuoteCache cache;
    private final LatestQuotes latestQuotes;

    LatestQuotesRestore(QuoteCache cache, LatestQuotes latestQuotes) {
        this.cache = cache;
        this.latestQuotes = latestQuotes;
    }

    @EventListener(ApplicationReadyEvent.class)
    void restoreLatestQuotes() {
        int restored = 0;
        for (Quote quote : latestQuotes.readAll()) {
            if (cache.update(quote)) {
                restored++;
            }
        }
        LOGGER.atInfo().addKeyValue("quotes", restored).log("Dernières cotations relues");
    }
}
