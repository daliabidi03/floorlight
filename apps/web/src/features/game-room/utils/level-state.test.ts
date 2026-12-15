import { describe, expect, it } from "vitest";

import { FAKE_ROOM } from "@/test/fake-game-room";

import {
  allowedLossRangeOf,
  chapterProgressOf,
  currentChapterNumberOf,
  finishedChaptersOf,
  levelStateOf,
  lockReasonOf,
  nextLevelToPlay,
} from "./level-state";

const FIRST = FAKE_ROOM.chapters[0]?.levels[0];
if (FIRST === undefined) {
  throw new Error("niveau absent");
}
const LEVEL = FIRST;

describe("état d'un niveau (EXT-239 § 5.7)", () => {
  it("prend chaque état tel que market-engine le donne", () => {
    expect(levelStateOf({ ...LEVEL, isPassed: true, isOpen: true }, false)).toBe("PASSED");
    expect(levelStateOf({ ...LEVEL, isPassed: false, isOpen: true, attempts: 2 }, false)).toBe(
      "TRIED",
    );
    expect(levelStateOf({ ...LEVEL, isPassed: false, isOpen: true, attempts: 0 }, false)).toBe(
      "OPEN",
    );
    expect(levelStateOf({ ...LEVEL, isPassed: false, isOpen: false, isEnabled: true }, false)).toBe(
      "LOCKED",
    );
    expect(
      levelStateOf({ ...LEVEL, isPassed: false, isOpen: false, isEnabled: false }, false),
    ).toBe("DISABLED");
    // Un administrateur qui teste : ouvert, jamais classé
    expect(levelStateOf({ ...LEVEL, isPassed: false, isOpen: true, attempts: 3 }, true)).toBe(
      "TEST",
    );
  });

  it("compte un chapitre et donne l'écart des pertes autorisées, sans rien inventer", () => {
    const levels = [
      { ...LEVEL, isPassed: true, isOpen: true, maxDrawdown: 0.15 },
      { ...LEVEL, isPassed: false, isOpen: true, maxDrawdown: 0.1 },
      { ...LEVEL, isPassed: false, isOpen: false, maxDrawdown: 0.08 },
    ];
    expect(chapterProgressOf(levels)).toEqual({ passed: 1, open: 2, total: 3 });
    expect(allowedLossRangeOf(levels)).toEqual({ min: 0.08, max: 0.15 });
    expect(allowedLossRangeOf([])).toBeNull();
  });
});

describe("suite de la salle (EXT-239 § 5.3)", () => {
  it("propose le premier niveau ouvert et pas encore réussi, et compte les chapitres terminés", () => {
    const [first, second, third] = FAKE_ROOM.chapters[0]?.levels ?? [];
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error("chapitre absent");
    }
    const room = {
      ...FAKE_ROOM,
      chapters: [
        {
          ...(FAKE_ROOM.chapters[0] ?? { number: 1, title: "", summary: "" }),
          levels: [
            { ...first, isPassed: true, isOpen: true },
            { ...second, isPassed: false, isOpen: true },
            { ...third, isPassed: false, isOpen: false },
          ],
        },
      ],
    };
    expect(nextLevelToPlay(room)?.code).toBe(second.code);
    expect(finishedChaptersOf(room)).toBe(0);
    expect(lockReasonOf(third)).toBe(`S'ouvre après le niveau ${String(third.position - 1)}.`);
  });
});

describe("chapitre en cours (EXT-243, A.2 n° 8)", () => {
  const closed = { ...LEVEL, isOpen: false, isPassed: false };
  const playable = { ...LEVEL, isOpen: true, isPassed: false };
  const passed = { ...LEVEL, isOpen: true, isPassed: true };

  it("prend le premier chapitre qui a un niveau ouvert et pas encore réussi", () => {
    expect(
      currentChapterNumberOf([
        { number: 1, levels: [passed, passed] },
        { number: 2, levels: [passed, playable] },
        { number: 3, levels: [closed] },
      ]),
    ).toBe(2);
  });

  it("sans niveau jouable, prend le premier chapitre non terminé, sinon le dernier", () => {
    expect(
      currentChapterNumberOf([
        { number: 1, levels: [passed] },
        { number: 2, levels: [closed] },
      ]),
    ).toBe(2);
    expect(
      currentChapterNumberOf([
        { number: 1, levels: [passed] },
        { number: 2, levels: [passed] },
      ]),
    ).toBe(2);
    expect(currentChapterNumberOf([])).toBeNull();
  });
});
