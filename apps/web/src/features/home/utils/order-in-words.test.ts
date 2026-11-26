import { describe, expect, it } from "vitest";

import type { DemoOrderOutcome } from "../hooks/useDemoOrder";
import { orderInWords } from "./order-in-words";

describe("l'ordre de démonstration en mots (EXT-241, V-32)", () => {
  it("dit « feu vert », jamais « feu feu vert »", () => {
    const blocked = {
      quantity: 100,
      risk: { light: "GREEN", score: 15 },
      execution: null,
    } as unknown as DemoOrderOutcome;

    const text = orderInWords(blocked);

    expect(text).toContain("feu vert (score 15 sur 100)");
    expect(text).not.toContain("feu feu");
  });
});
