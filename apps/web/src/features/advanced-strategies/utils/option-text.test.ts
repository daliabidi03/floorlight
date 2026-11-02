import { describe, expect, it } from "vitest";

import type { OptionStrategyEvaluationResponse } from "@/shared/lib/api/generated/market-engine";

import {
  breakevensText,
  deltaHedgeText,
  legLabel,
  limitText,
  payoffTakeaway,
  setupCostText,
} from "./option-text";

type TakeawayInput = Parameters<typeof payoffTakeaway>[0];

const STRADDLE = {
  kind: "STRADDLE",
  name: "Straddle",
  summary: "",
  defaultMoneyness: [1],
} satisfies OptionStrategyEvaluationResponse["strategy"];

function curve(first: number, last: number): TakeawayInput["curve"] {
  return [
    { price: 80, atExpiry: first, today: first },
    { price: 120, atExpiry: last, today: last },
  ];
}

/** Espaces insécables de fr-FR remplacées, pour comparer des phrases lisibles. */
function plain(text: string): string {
  return text.replace(/\u202f|\u00a0/g, " ");
}

describe("textes du laboratoire des options", () => {
  it("nomme chaque jambe avec son sens et son prix d'exercice", () => {
    expect(
      plain(
        legLabel(
          {
            kind: "CALL",
            side: "SHORT",
            strike: "73.64",
            price: "1.2",
            greeks: { delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 },
          },
          "USD",
        ),
      ),
    ).toBe("Call vendu, prix d'exercice 73,64 USD");
    expect(
      legLabel(
        {
          kind: "SHARES",
          side: "LONG",
          strike: null,
          price: "70",
          greeks: { delta: 1, gamma: 0, vega: 0, theta: 0, rho: 0 },
        },
        "USD",
      ),
    ).toBe("Action achetée");
  });

  it("dit si la mise en place se paie ou s'encaisse", () => {
    expect(plain(setupCostText("6950.12", "USD"))).toBe("Vous payez 6 950,12 USD");
    expect(plain(setupCostText("-150", "EUR"))).toBe("Vous encaissez 150,00 EUR");
  });

  it("écrit les extrêmes sans limite et les seuils", () => {
    expect(limitText(null, "USD")).toBe("Sans limite");
    expect(plain(breakevensText(["92.5", "107.5"], "USD"))).toBe("92,50 USD et 107,50 USD");
    expect(breakevensText([], "USD")).toBe("Aucun");
  });

  it("dit quoi faire pour un delta nul", () => {
    expect(deltaHedgeText(-52)).toBe("Pour un delta nul, vendez 52 actions.");
    expect(deltaHedgeText(1)).toBe("Pour un delta nul, achetez 1 action.");
    expect(deltaHedgeText(0)).toBe(
      "La position est déjà neutre : aucune action à acheter ni à vendre.",
    );
  });

  it("retient où la stratégie gagne, et ses extrêmes", () => {
    const straddle: TakeawayInput = {
      strategy: STRADDLE,
      breakevens: ["92.5", "107.5"],
      curve: curve(500, 500),
      maxGain: null,
      maxLoss: "750",
    };
    expect(plain(payoffTakeaway(straddle, "USD"))).toBe(
      "Straddle : à l'échéance, elle gagne si le cours finit au-dessous de 92,50 USD ou au-dessus de 107,50 USD ; elle perd au pire 750,00 USD et gagne sans limite.",
    );
    const coveredCall: TakeawayInput = {
      strategy: { ...STRADDLE, kind: "COVERED_CALL", name: "Call couvert" },
      breakevens: ["98.5"],
      curve: curve(-1850, 1150),
      maxGain: "1150",
      maxLoss: "9850",
    };
    expect(plain(payoffTakeaway(coveredCall, "USD"))).toBe(
      "Call couvert : à l'échéance, elle gagne si le cours finit au-dessus de 98,50 USD ; elle perd au pire 9 850,00 USD et gagne au mieux 1 150,00 USD.",
    );
  });
});
