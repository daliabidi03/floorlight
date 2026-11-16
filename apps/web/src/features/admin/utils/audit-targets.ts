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
};

/** Les cibles dont l'identifiant est un code (un rôle) : il s'affiche en français. */
const TARGET_ID_LABELS: Record<string, Record<string, string>> = {
  ROLE: ROLE_LABELS,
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
