/** Durée d'une leçon : « 7 min ». */
export function durationText(minutes: number): string {
  return `${String(minutes)} min`;
}

/** Place d'une leçon dans son parcours : « leçon 7 sur 8 ». */
export function positionText(position: number, lessonCount: number): string {
  return `leçon ${String(position)} sur ${String(lessonCount)}`;
}

export type CourseLevelCode = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

/** Le niveau d'un parcours dans l'adresse, en français : /academy/evaluations/debutant. */
export const LEVEL_SLUGS: Record<CourseLevelCode, string> = {
  BEGINNER: "debutant",
  INTERMEDIATE: "intermediaire",
  ADVANCED: "avance",
};

const LEVELS: CourseLevelCode[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

export function levelOfSlug(slug: string): CourseLevelCode | null {
  return LEVELS.find((level) => LEVEL_SLUGS[level] === slug) ?? null;
}

export function evaluationPath(level: CourseLevelCode): string {
  return `/academy/evaluations/${LEVEL_SLUGS[level]}`;
}

/** « 3 leçons validées sur 8 ». */
export function passedText(passed: number, total: number): string {
  return `${String(passed)} ${passed > 1 ? "leçons validées" : "leçon validée"} sur ${String(total)}`;
}

/** « 2 exercices réussis sur 7 ». */
export function exercisesText(passed: number, total: number): string {
  return `${String(passed)} ${passed > 1 ? "exercices réussis" : "exercice réussi"} sur ${String(total)}`;
}
