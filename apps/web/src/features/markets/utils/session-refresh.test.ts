import { describe, expect, it } from "vitest";

import { untilNextSessionChange } from "./session-refresh";

const NOW = Date.parse("2026-10-29T13:00:00Z");

describe("relecture des places au prochain changement d'état", () => {
  it("relit une seconde après le plus proche changement", () => {
    expect(untilNextSessionChange(["2026-10-29T13:00:20Z", "2026-10-29T14:00:00Z"], NOW)).toBe(
      21_000,
    );
  });

  it("relit au moins chaque minute, et jamais avant une seconde", () => {
    expect(untilNextSessionChange(["2026-10-29T18:00:00Z"], NOW)).toBe(61_000);
    expect(untilNextSessionChange(["2026-10-29T12:59:00Z"], NOW)).toBe(1_000);
    expect(untilNextSessionChange([], NOW)).toBe(61_000);
  });
});
