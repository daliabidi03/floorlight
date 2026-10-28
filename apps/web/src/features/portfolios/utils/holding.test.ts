import { describe, expect, it } from "vitest";

import { formatHoldingDuration } from "./holding";

describe("durée de détention", () => {
  it("s'écrit en jours, heures et minutes", () => {
    expect(formatHoldingDuration("2026-10-26T10:00:00Z", "2026-10-29T14:30:00Z")).toBe("3 j 4 h");
    expect(formatHoldingDuration("2026-10-28T10:00:00Z", "2026-10-28T12:15:00Z")).toBe(
      "2 h 15 min",
    );
    expect(formatHoldingDuration("2026-10-28T10:00:00Z", "2026-10-28T10:12:40Z")).toBe("12 min");
    expect(formatHoldingDuration("2026-10-28T10:00:00Z", "2026-10-28T10:00:20Z")).toBe(
      "moins d'une minute",
    );
  });
});
