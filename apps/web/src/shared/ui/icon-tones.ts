/** La teinte de la pastille d'icône d'une case (EXT-212) : vert de l'action par défaut, violet IA, etc. */
export type CardIconTone = "info" | "ai" | "gain" | "loss" | "warning" | "neutral";

/** Fond teinté et couleur de l'icône, pour chaque teinte (jetons de l'ADR-096). */
export const ICON_TONES: Record<CardIconTone, string> = {
  info: "bg-accent/12 text-accent",
  ai: "bg-ai/15 text-ai-text",
  gain: "bg-gain/15 text-gain-text",
  loss: "bg-loss/15 text-loss-text",
  warning: "bg-warning/15 text-warning-text",
  neutral: "bg-surface-2 text-text-muted",
};

/** La couleur seule de l'icône, pour la grande icône d'un en-tête de page (EXT-226). */
export const ICON_TEXT_TONES: Record<CardIconTone, string> = {
  info: "text-info-text",
  ai: "text-ai-text",
  gain: "text-gain-text",
  loss: "text-loss-text",
  warning: "text-warning-text",
  neutral: "text-text-muted",
};
