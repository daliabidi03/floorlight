import type { GameLevelResponse, GameRoomResponse } from "@/shared/lib/api/generated/market-engine";

/**
 * L'état d'un niveau pour ce joueur, tel que market-engine le donne (EXT-239 § 5.7) : réussi, joué
 * sans réussite, ouvert, fermé par l'ordre des réussites, fermé par l'administration ; en mode test,
 * tout est ouvert hors classement. « En cours » n'est pas dans la réponse de la salle : il ne
 * s'affiche pas ici (la partie en cours se voit sur sa propre page).
 */
export type LevelState = "PASSED" | "TRIED" | "OPEN" | "LOCKED" | "DISABLED" | "TEST";

export function levelStateOf(level: GameLevelResponse, isTester: boolean): LevelState {
  if (level.isPassed) {
    return "PASSED";
  }
  if (!level.isOpen) {
    return level.isEnabled ? "LOCKED" : "DISABLED";
  }
  if (isTester) {
    return "TEST";
  }
  return level.attempts > 0 ? "TRIED" : "OPEN";
}

export const LEVEL_STATE_LABELS: Record<LevelState, string> = {
  PASSED: "Réussi",
  TRIED: "Pas encore réussi",
  OPEN: "Disponible",
  LOCKED: "Verrouillé",
  DISABLED: "Fermé par l'administration",
  TEST: "Ouvert pour le test",
};

/**
 * Pourquoi un niveau verrouillé ne se lance pas : la règle réelle de market-engine (un niveau
 * s'ouvre quand le précédent, dans l'ordre, est réussi), dite avec le numéro du précédent.
 */
export function lockReasonOf(level: GameLevelResponse): string {
  return `S'ouvre après le niveau ${String(level.position - 1)}.`;
}

/** Ce qu'un chapitre a de réussi et d'ouvert, compté sur ses niveaux. */
export function chapterProgressOf(levels: GameLevelResponse[]): {
  passed: number;
  open: number;
  total: number;
} {
  return {
    passed: levels.filter((level) => level.isPassed).length,
    open: levels.filter((level) => level.isOpen).length,
    total: levels.length,
  };
}

/**
 * Le chapitre en cours (EXT-243, A.2 n° 8), le seul ouvert à l'arrivée : le premier qui a un niveau
 * ouvert et pas encore réussi ; sinon le premier qui n'est pas terminé ; sinon le dernier.
 */
export function currentChapterNumberOf(
  chapters: { number: number; levels: GameLevelResponse[] }[],
): number | null {
  const playable = chapters.find((chapter) =>
    chapter.levels.some((level) => level.isOpen && !level.isPassed),
  );
  const unfinished = chapters.find((chapter) => chapter.levels.some((level) => !level.isPassed));
  return (playable ?? unfinished ?? chapters.at(-1))?.number ?? null;
}

/** La plus petite et la plus grande perte autorisée parmi les niveaux (fractions : 0,15). */
export function allowedLossRangeOf(
  levels: GameLevelResponse[],
): { min: number; max: number } | null {
  if (levels.length === 0) {
    return null;
  }
  const losses = levels.map((level) => level.maxDrawdown);
  return { min: Math.min(...losses), max: Math.max(...losses) };
}

/**
 * Le niveau à jouer ensuite : le premier, dans l'ordre, ouvert et pas encore réussi, à partir du
 * départ donné par le test de niveau (EXT-249) ; une fois la suite finie, ceux d'avant le départ.
 */
export function nextLevelToPlay(room: GameRoomResponse): GameLevelResponse | null {
  const start = room.placement?.startLevelPosition ?? 1;
  const playable = room.chapters
    .flatMap((chapter) => chapter.levels)
    .filter((level) => level.isOpen && !level.isPassed);
  return playable.find((level) => level.position >= start) ?? playable[0] ?? null;
}

/** Un joueur qui n'a encore rien joué ni passé le test (EXT-249) : on le lui propose d'abord. */
export function isNewPlayer(room: GameRoomResponse): boolean {
  return (
    !room.isTester &&
    (room.placement ?? null) === null &&
    room.chapters.every((chapter) => chapter.levels.every((level) => level.attempts === 0))
  );
}

/** Les chapitres dont tous les niveaux sont réussis. */
export function finishedChaptersOf(room: GameRoomResponse): number {
  return room.chapters.filter(
    (chapter) => chapter.levels.length > 0 && chapter.levels.every((level) => level.isPassed),
  ).length;
}
