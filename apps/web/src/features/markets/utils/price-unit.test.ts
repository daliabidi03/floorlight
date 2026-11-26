import { describe, expect, it } from "vitest";

import { priceUnitOf } from "./price-unit";

describe("priceUnitOf (EXT-242, V-34)", () => {
  it("compte un indice en points et un autre instrument dans sa devise", () => {
    expect(priceUnitOf({ assetClass: "INDEX", currency: "USD" })).toBe("pts");
    expect(priceUnitOf({ assetClass: "EQUITY", currency: "USD" })).toBe("USD");
  });
});
