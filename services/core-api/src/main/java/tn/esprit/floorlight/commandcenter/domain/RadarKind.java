package tn.esprit.floorlight.commandcenter.domain;

/** Le type d'un événement du Radar, dans l'ordre où il départage deux importances égales. */
public enum RadarKind {
    /** Un ordre ou une protection près de son seuil, une alerte de risque ouverte. */
    RISK,
    /** Une séance inhabituelle (z-score, Isolation Forest). */
    ANOMALY,
    /** Une des plus fortes variations du jour. */
    MOVE,
    /** Une actualité et son ton. */
    NEWS,
    /** Une prochaine publication de l'agenda économique. */
    AGENDA
}
