import { describe, expect, it } from "vitest";

import {
  hasFilters,
  NO_FILTERS,
  periodProblem,
  searchFromView,
  toQueryParams,
  viewFromSearch,
} from "./history-view";

describe("Vue de l'historique des transactions (TRD-05)", () => {
  it("lit l'adresse et ignore les valeurs inconnues", () => {
    const view = viewFromSearch(
      new URLSearchParams("symbol=KO&side=SELL&type=BOGUS&sort=NOTIONAL&order=asc&page=2"),
    );

    expect(view.filters).toEqual({ ...NO_FILTERS, symbol: "KO", side: "SELL" });
    expect(view.sort).toBe("NOTIONAL");
    expect(view.isAscending).toBe(true);
    expect(view.page).toBe(2);
    expect(viewFromSearch(new URLSearchParams("sort=PASSWORD&page=-1")).sort).toBe("EXECUTED_AT");
  });

  it("n'écrit dans l'adresse que ce qui diffère des valeurs par défaut", () => {
    const view = viewFromSearch(new URLSearchParams(""));

    expect(searchFromView(view).toString()).toBe("");
    expect(
      searchFromView({ ...view, filters: { ...NO_FILTERS, side: "BUY" }, page: 1 }).toString(),
    ).toBe("side=BUY&page=1");
  });

  it("demande la journée entière de la date de fin, dans le fuseau de l'appareil", () => {
    const view = viewFromSearch(new URLSearchParams("from=2026-10-27&to=2026-10-28&symbol=ko"));

    const params = toQueryParams(view, 0, 25);

    expect(params.from).toBe(new Date("2026-10-27T00:00:00").toISOString());
    expect(params.to).toBe(new Date("2026-10-29T00:00:00").toISOString());
    expect(params.symbol).toBe("KO");
    expect(params).not.toHaveProperty("side");
  });

  it("signale une période à l'envers", () => {
    expect(periodProblem({ ...NO_FILTERS, from: "2026-10-28", to: "2026-10-27" })).toBe(
      "La date de début doit précéder la date de fin.",
    );
    expect(periodProblem({ ...NO_FILTERS, from: "2026-10-28", to: "2026-10-28" })).toBeNull();
    expect(hasFilters(NO_FILTERS)).toBe(false);
  });
});
