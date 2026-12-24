import type {
  PlacementCorrectionResponse,
  PlacementTestResponse,
} from "@/shared/lib/api/generated/market-engine";

import { FAKE_ROOM } from "./fake-game-room";

/** Un test de niveau raccourci à deux questions : l'écran ne compte que ce que le serveur envoie. */
export const FAKE_PLACEMENT_TEST: PlacementTestResponse = {
  questions: [
    {
      code: "une-action",
      prompt: "Que possédez-vous quand vous achetez une action ?",
      choices: ["Un prêt", "Une petite part de l'entreprise", "Un bon d'achat", "Une garantie"],
    },
    {
      code: "volatilite",
      prompt: "Que mesure la volatilité d'un actif ?",
      choices: ["L'ampleur des variations", "Son bénéfice", "Ses acheteurs", "Sa hausse"],
    },
  ],
  placement: null,
  nextAttemptAt: null,
};

export const FAKE_PLACEMENT = {
  startChapter: 2,
  startLevelCode: "la-bulle",
  startLevelPosition: 4,
  startLevelTitle: "La bulle de Nuvola",
  takenAt: "2026-12-24T10:00:00Z",
};

export const FAKE_CORRECTION: PlacementCorrectionResponse = {
  correctCount: 1,
  questionCount: 2,
  blocks: [
    {
      chapter: 1,
      title: "Premiers réflexes",
      correct: 1,
      total: 1,
      required: 1,
      isValidated: true,
    },
    {
      chapter: 2,
      title: "Les grands mécanismes",
      correct: 0,
      total: 1,
      required: 1,
      isValidated: false,
    },
  ],
  answers: [
    {
      questionCode: "une-action",
      prompt: "Que possédez-vous quand vous achetez une action ?",
      choices: ["Un prêt", "Une petite part de l'entreprise", "Un bon d'achat", "Une garantie"],
      chosenIndex: 1,
      answerIndex: 1,
      isCorrect: true,
      explanation: "Une action est une part du capital.",
    },
    {
      questionCode: "volatilite",
      prompt: "Que mesure la volatilité d'un actif ?",
      choices: ["L'ampleur des variations", "Son bénéfice", "Ses acheteurs", "Sa hausse"],
      chosenIndex: null,
      answerIndex: 0,
      isCorrect: false,
      explanation: "Un actif volatil bouge beaucoup.",
    },
  ],
  attemptChapter: 2,
  placement: FAKE_PLACEMENT,
  nextAttemptAt: "2026-12-25T10:00:00Z",
};

/** La salle après le test : les niveaux 1 à 4 ouverts, rien de réussi. */
export const FAKE_ROOM_PLACED = {
  ...FAKE_ROOM,
  placement: FAKE_PLACEMENT,
  chapters: FAKE_ROOM.chapters.map((chapter) => ({
    ...chapter,
    levels: chapter.levels.map((level) => ({ ...level, isOpen: level.position <= 4 })),
  })),
};
