import { ROLE_LABELS } from "@/features/auth/utils/roles";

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
  ROLE: "Rôle",
  // EXT-242 : les codes restés bruts dans le journal (« STRESS_THRESHOLD »…)
  LIVE_STRATEGY: "Stratégie en direct",
  AI_DATASET: "Jeu de données d'IA",
  STRESS_SCENARIO: "Scénario de stress",
  STRESS_THRESHOLD: "Seuil de stress",
  STRESS_TEST: "Stress test",
  DIVERSIFICATION_POLICY: "Politique de diversification",
  PRICE_ALERT: "Alerte de prix",
  GAME_LEVEL: "Niveau de la Salle des jeux",
  ENDPOINT: "Route de l'API",
  MODEL_PORTFOLIO: "Portefeuille modèle",
  SENTIMENT_ANALYSIS: "Analyse de sentiment",
  ISLAMIC_SCREENING: "Filtre de conformité islamique",
  ANNOUNCEMENT: "Annonce",
  TABLE: "Table",
  DATA_FEED: "Flux de données",
};

/** Les cibles dont l'identifiant est un code (un rôle) : il s'affiche en français. */
const TARGET_ID_LABELS: Record<string, Record<string, string>> = {
  ROLE: ROLE_LABELS,
  STRESS_THRESHOLD: { SOLVENCY_RATIO: "Ratio de solvabilité" },
  ISLAMIC_SCREENING: { settings: "Réglages" },
  DEMO: { clients: "Clients de démonstration" },
  DATA_FEED: { NEWS: "Actualités" },
};

/** Nom français d'un type de cible du journal ; un type encore inconnu reste lisible tel quel. */
export function auditTargetLabel(targetType: string): string {
  return TARGET_LABELS[targetType] ?? targetType;
}

/** Identifiant d'une cible, en français quand c'est un code (ex. le rôle d'un aperçu, EXT-127). */
export function auditTargetIdLabel(targetType: string, targetId: string | null): string {
  if (targetId === null) {
    return "";
  }
  return TARGET_ID_LABELS[targetType]?.[targetId] ?? targetId;
}
