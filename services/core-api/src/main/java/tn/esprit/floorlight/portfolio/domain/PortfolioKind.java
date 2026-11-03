package tn.esprit.floorlight.portfolio.domain;

/**
 * Personnel (TRD-04), ou dédié à un concours de l'Arène (FOR-06, ADR-026 D1) : jamais réinitialisé,
 * hors de la limite des portefeuilles personnels, et tradé seulement pendant le concours.
 */
public enum PortfolioKind {
    PERSONAL,
    COMPETITION
}
