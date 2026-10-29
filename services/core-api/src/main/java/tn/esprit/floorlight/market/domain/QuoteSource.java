package tn.esprit.floorlight.market.domain;

/**
 * Origine d'un prix, affichée par un badge (règle d'or 6) : Simulé, Rejeu historique, Réel différé,
 * ou Calculé (une obligation, sur la dernière courbe de taux officielle publiée : pas une cotation).
 */
public enum QuoteSource {
    SIMULATED,
    HISTORICAL_REPLAY,
    REAL_DELAYED,
    COMPUTED_FROM_CURVE
}
