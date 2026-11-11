import { describe, expect, it } from "vitest";

import type { LessonBlockResponse } from "@/shared/lib/api/generated/core-api";

import { splitSection } from "./lesson-reading";

const paragraph = (text: string): LessonBlockResponse => ({ kind: "PARAGRAPH", text, items: [] });

describe("Lire une section par l'essentiel (EXT-81)", () => {
  it("met ce qu'il faut retenir en tête, garde la première explication et l'exemple, replie le reste", () => {
    const example: LessonBlockResponse = { kind: "EXAMPLE", text: "Coca-Cola", items: ["71,23"] };
    const keyPoint: LessonBlockResponse = { kind: "KEY_POINT", text: "Retenir", items: [] };
    const bullets: LessonBlockResponse = { kind: "BULLETS", text: null, items: ["a", "b"] };

    const { first, more } = splitSection([paragraph("Un"), bullets, example, keyPoint]);

    expect(first).toEqual([keyPoint, paragraph("Un"), example]);
    expect(more).toEqual([bullets]);
  });

  it("une section courte se lit en entier, sans rien à déplier", () => {
    expect(splitSection([paragraph("Seul")]).more).toEqual([]);
  });
});
