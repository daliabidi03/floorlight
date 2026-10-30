package tn.esprit.floorlight.market.domain;

import java.time.Instant;
import java.util.Set;

/** Où market-engine lit les instruments regardés (port du domaine, réalisé par Redis). */
public interface WatchedSymbolsStore {

    /** Publie les instruments regardés jusqu'à {@code expiresAt} et oublie ceux qui ont expiré. */
    void publish(Set<String> symbols, Instant expiresAt, Instant now);
}
