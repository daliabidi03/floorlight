import type { CourseResponseLevel, LessonBlockResponse } from "@/shared/lib/api/generated/core-api";
import type { ArchiveSlug } from "@/shared/lib/archive-images";

/**
 * Une section de leçon lue d'abord par l'essentiel (EXT-81) : ce qu'il faut retenir, puis la
 * première explication et chaque exemple chiffré ; le reste du texte se déplie à la demande.
 * Rien n'est retiré : tout reste lisible, en un clic.
 */
export function splitSection(blocks: LessonBlockResponse[]): {
  first: LessonBlockResponse[];
  more: LessonBlockResponse[];
} {
  const keyPoints = blocks.filter((block) => block.kind === "KEY_POINT");
  const others = blocks.filter((block) => block.kind !== "KEY_POINT");
  const firstExplanation = others.find((block) => block.kind !== "EXAMPLE");
  const first = [
    ...keyPoints,
    ...others.filter((block) => block === firstExplanation || block.kind === "EXAMPLE"),
  ];
  return { first, more: others.filter((block) => !first.includes(block)) };
}

/** L'image de chaque parcours : une image d'archive du site (EXT-64), créditée sur les sources. */
export const COURSE_IMAGES: Record<CourseResponseLevel, ArchiveSlug> = {
  BEGINNER: "registre",
  INTERMEDIATE: "parquet-toronto-1937",
  ADVANCED: "ordinateur-ibm-704",
};

/**
 * L'image de chaque leçon (EXT-112), choisie pour son sujet parmi les images d'archive du site
 * (domaine public ou CC0, créditées sur les sources) ; une leçon nouvelle prend la salle de lecture.
 */
const LESSON_IMAGES: Record<string, ArchiveSlug> = {
  "la-salle-de-marche": "parquet-new-york-1963",
  "fiche-actions": "wall-street-1929",
  "fiche-obligations": "registre",
  "fiche-matieres-premieres": "carte-du-monde-1689",
  "fiche-devises": "monnaies-romaines",
  "lire-un-prix": "telescripteur",
  "passer-son-premier-ordre": "parquet-toronto-1937",
  "suivre-son-portefeuille": "registre",
  "volatilite-et-drawdown": "wall-street-1929",
  "stop-loss-et-take-profit": "chambre-forte-1967",
  diversifier: "monnaies-romaines",
  "les-couts-d-une-operation": "machine-a-calculer",
  "lire-un-graphique": "telescripteur",
  "moyennes-mobiles": "telescripteur",
  "rsi-macd-bollinger": "telescripteur",
  "value-at-risk": "chambre-forte-1967",
  "sharpe-et-sortino": "machine-a-calculer",
  "backtester-sans-se-tromper": "ordinateur-ibm-704",
  "taux-inflation-et-marches": "carte-du-monde-1689",
  "les-options": "joueurs-d-echecs",
  "strategies-d-options": "joueurs-d-echecs",
  "couverture-et-paires": "joueurs-d-echecs",
};

export function lessonImageOf(slug: string): ArchiveSlug {
  return LESSON_IMAGES[slug] ?? "salle-de-lecture";
}
