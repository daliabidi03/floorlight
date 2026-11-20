import { describe, expect, it } from "vitest";

import { isInPeriod, periodOf, periodStart } from "./dashboard-period";

const NOW = new Date(2026, 10, 20, 14, 30);

describe("période du tableau de bord (EXT-201)", () => {
  it("lit la période dans l'adresse, un mois sinon", () => {
    expect(periodOf("3M")).toBe("3M");
    expect(periodOf("inconnue")).toBe("1M");
    expect(periodOf(null)).toBe("1M");
  });

  it("commence à minuit pour « Aujourd'hui », N jours avant sinon", () => {
    expect(periodStart("TODAY", NOW)).toEqual(new Date(2026, 10, 20));
    expect(periodStart("1W", NOW)).toEqual(new Date(2026, 10, 13, 14, 30));
  });

  it("garde ce qui tombe dans la période", () => {
    expect(isInPeriod(new Date(2026, 10, 20, 9).toISOString(), "TODAY", NOW)).toBe(true);
    expect(isInPeriod(new Date(2026, 10, 19, 23).toISOString(), "TODAY", NOW)).toBe(false);
    expect(isInPeriod(new Date(2026, 9, 1).toISOString(), "3M", NOW)).toBe(true);
  });
});
