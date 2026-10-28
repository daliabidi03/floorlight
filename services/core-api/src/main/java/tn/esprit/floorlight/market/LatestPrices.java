package tn.esprit.floorlight.market;

import java.util.Optional;

/** Dernières cotations reçues de market-engine, en mémoire (ADR-002 D5). */
public interface LatestPrices {

    Optional<LatestPrice> latest(String symbol);
}
