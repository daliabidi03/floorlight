package tn.esprit.floorlight.market.domain;

/** Origine d'un prix, affichée par un badge (règle d'or 6) : Simulé, Rejeu historique, Réel différé. */
public enum QuoteSource {
    SIMULATED,
    HISTORICAL_REPLAY,
    REAL_DELAYED
}
