const TARGET_LABELS: Record<string, string> = {
  ORDER: "Ordre",
  USER: "Utilisateur",
  PROTECTION: "Protection",
  PORTFOLIO: "Portefeuille",
  LESSON: "Leçon",
  ENGINE_SETTINGS: "Réglages du moteur",
  NEWS_FEED: "Flux d'actualités",
  COMPETITION: "Concours",
  INSTRUMENT: "Instrument",
  TREND_MODEL: "Modèle de tendance",
  ASSET_SCORE_MODEL: "Score des actifs",
  MARKET_SCENARIO: "Scénario de marché",
  DATA_SOURCE: "Source de données",
  DEMO: "Démonstration",
};

/** Nom français d'un type de cible du journal ; un type encore inconnu reste lisible tel quel. */
export function auditTargetLabel(targetType: string): string {
  return TARGET_LABELS[targetType] ?? targetType;
}
