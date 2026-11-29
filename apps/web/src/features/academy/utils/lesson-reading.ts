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
