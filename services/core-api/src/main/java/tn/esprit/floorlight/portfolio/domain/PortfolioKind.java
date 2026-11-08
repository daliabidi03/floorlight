package tn.esprit.floorlight.portfolio.domain;

/**
 * Personnel (TRD-04) ; dédié à un concours de l'Arène (FOR-06, ADR-026 D1) : jamais réinitialisé,
 * hors de la limite des portefeuilles personnels, et tradé seulement pendant le concours ; ou
 * d'exemple (EXT-28, ADR-045) : créé par {@code task seed}, étiqueté « Exemple », un par compte, hors
 * de la limite, et tradé comme un portefeuille personnel.
 */
public enum PortfolioKind {
    PERSONAL,
    COMPETITION,
    EXAMPLE
}
