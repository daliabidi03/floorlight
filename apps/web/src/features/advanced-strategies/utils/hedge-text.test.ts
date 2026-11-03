import { describe, expect, it } from "vitest";

import { hedgeOrderText, hedgeTakeaway, hedgeUnitsText } from "./hedge-text";

const BRENT = { symbol: "BZ", name: "Pétrole brut Brent" };
const PERIOD = { hedgeDay: "2026-05-05", verificationLastDay: "2026-11-03" };

describe("textes du laboratoire de la couverture", () => {
  it("dit combien vendre, ou acheter quand le ratio est négatif", () => {
    expect(hedgeUnitsText({ units: 84, hedge: BRENT })).toBe("Vendre 84 BZ");
    expect(hedgeUnitsText({ units: -12, hedge: BRENT })).toBe("Acheter 12 BZ");
    expect(hedgeUnitsText({ units: 0, hedge: BRENT })).toBe("Rien à vendre");
    const order = hedgeOrderText(
      { units: 84, hedge: BRENT, hedgePrice: "109.87", hedgeNotional: "9229.08" },
      "USD",
    ).replace(/\u202f|\u00a0/g, " ");
    expect(order).toBe(
      "vendre 84 Pétrole brut Brent (BZ) au cours de 109,87 USD, soit 9 229,08 USD",
    );
  });

  it("dit quand la couverture a ajouté du risque", () => {
    const text = hedgeTakeaway({
      ...PERIOD,
      varianceReduction: -0.047,
      unhedged: { volatility: 0.21, worstDay: "-300", pnl: "120" },
      hedged: { volatility: 0.215, worstDay: "-310", pnl: "80" },
    }).replace(/\u202f|\u00a0/g, " ");
    expect(text).toBe(
      "Sur la vérification (du 05/05/2026 au 03/11/2026), la couverture a ajouté du risque au lieu d'en retirer (volatilité de 21,0 % seule, 21,5 % couverte) : le lien estimé ne s'est pas maintenu.",
    );
  });
});
