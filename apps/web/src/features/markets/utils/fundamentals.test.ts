import { describe, expect, it } from "vitest";

import { fakeFundamentals, fakeInstrumentDetail, KO_EQUITY_FUNDAMENTALS } from "@/test/fake-market";

import {
  bondTakeaway,
  conversionSentence,
  currencyTakeaway,
  dividendBasisLabel,
  equityTakeaway,
  filingLabel,
  newerReportSentence,
  formatAccountAmount,
  formatMultiple,
  formatRatioPercent,
} from "./fundamentals";

/** Espaces insécables (fines ou non, selon la version d'ICU) → espaces simples. */
function normalizeSpaces(text: string | null): string | null {
  return text === null ? null : text.replace(/[\u00a0\u202f]/g, " ");
}

describe("Fiche fondamentale : affichage (ANA-02)", () => {
  it("écrit les montants des comptes en milliards et les montants par action en entier", () => {
    expect(normalizeSpaces(formatAccountAmount("REVENUE", "47941000000", "USD"))).toBe(
      "47,94 Md USD",
    );
    expect(normalizeSpaces(formatAccountAmount("TOTAL_ASSETS", "4424900000000", "USD"))).toBe(
      "4 424,90 Md USD",
    );
    expect(normalizeSpaces(formatAccountAmount("NET_INCOME", "-250000000", "EUR"))).toBe(
      "-250,00 M EUR",
    );
    expect(normalizeSpaces(formatAccountAmount("DILUTED_EPS", "3.04", "USD"))).toBe("3,04 USD");
  });

  it("dit ce que désigne le dividende publié", () => {
    expect(dividendBasisLabel("PROPOSED", 2025)).toBe("proposé au titre de 2025");
    expect(dividendBasisLabel("PAID", 2025)).toBe("versé en 2025");
    expect(dividendBasisLabel("DECLARED", 2025)).toBe("déclaré en 2025");
  });

  it("écrit les ratios : PER et levier au dixième, rendement et endettement en pourcentage", () => {
    expect(formatMultiple("23.0263")).toBe("23,0");
    expect(normalizeSpaces(formatRatioPercent("0.0291"))).toBe("2,91 %");
    expect(normalizeSpaces(formatRatioPercent("1.0949"))).toBe("109,49 %");
    expect(normalizeSpaces(formatRatioPercent("-0.1582"))).toBe("-15,82 %");
  });

  it("résume une action par son PER et son rendement", () => {
    expect(normalizeSpaces(equityTakeaway("Coca-Cola", KO_EQUITY_FUNDAMENTALS))).toBe(
      "Au cours actuel, Coca-Cola vaut 23,0 fois son bénéfice par action de 2025 ; " +
        "son dividende rapporte 2,91 % par an à ce cours.",
    );
  });

  it("ne résume pas une action sans ratio au cours (rejeu, cours absent)", () => {
    const replay = {
      ...KO_EQUITY_FUNDAMENTALS,
      ratios: { ...KO_EQUITY_FUNDAMENTALS.ratios, priceEarnings: null },
      ratiosStatus: "REPLAY" as const,
    };

    expect(equityTakeaway("Coca-Cola", replay)).toBeNull();
  });

  it("dit quelle devise rémunère le mieux, et de combien (portage)", () => {
    const pair = fakeFundamentals(fakeInstrumentDetail()).currencyPair;
    if (pair === null) {
      throw new Error("paire attendue");
    }

    // 2,50 % (BCE) - 3,875 % (Fed) = -1,375 point
    expect(normalizeSpaces(currencyTakeaway(pair))).toBe(
      "Le taux directeur américain dépasse celui de la zone euro de 1,38 pt : à risque égal, " +
        "placer en USD rapporte plus qu'en EUR, ce qui attire les capitaux vers le dollar.",
    );
    expect(currencyTakeaway({ ...pair, policyRateDifferential: 0 })).toBe(
      "Les deux banques centrales ont le même taux directeur : l'écart de taux ne favorise aucune des deux devises.",
    );
    expect(currencyTakeaway({ ...pair, policyRateDifferential: null })).toBeNull();
  });

  it("ne nomme que les chiffres convertis dans la devise du cours", () => {
    // TotalEnergies : BPA publié en USD, dividende déjà en EUR, cours en EUR
    const totalEnergies = {
      ...KO_EQUITY_FUNDAMENTALS,
      figures: KO_EQUITY_FUNDAMENTALS.figures.map((figure) =>
        figure.metric === "DIVIDEND_PER_SHARE" ? { ...figure, currency: "EUR" } : figure,
      ),
      price: {
        value: "55.00",
        currency: "EUR",
        source: "SIMULATED" as const,
        at: "2026-10-27T14:00:00Z",
      },
      conversion: {
        pairSymbol: "EURUSD",
        baseCurrency: "EUR",
        quoteCurrency: "USD",
        rate: "1.1650",
        at: "2026-10-27T14:00:00Z",
      },
    };

    expect(conversionSentence(totalEnergies)).toBe(
      "BPA publié en USD, ramené en EUR au cours EUR/USD de 1,1650.",
    );
    expect(conversionSentence(KO_EQUITY_FUNDAMENTALS)).toBeNull();
  });

  it("cite le rapport annuel selon sa source et la clôture de son exercice", () => {
    expect(filingLabel("SEC_EDGAR", "2025-03-31")).toBe(
      "Rapport annuel de l'exercice clos le 31/03/2025, déposé à la SEC",
    );
    expect(filingLabel("ESEF_FILINGS", "2024-12-31")).toBe(
      "Rapport financier annuel de l'exercice clos le 31/12/2024, au format européen ESEF",
    );
  });

  it("dit qu'un rapport plus récent est attendu", () => {
    expect(newerReportSentence("2025-03-31")).toMatch(
      /^Ces comptes sont ceux de l'exercice clos le 31\/03\/2025 : un rapport plus récent/,
    );
  });

  it("compare le rendement d'une obligation à son coupon", () => {
    expect(normalizeSpaces(bondTakeaway(0.050175, "94.437", "0.0425", "2035-11-15"))).toBe(
      "Au prix de 94,437, cette obligation rapporte 5,02 % par an jusqu'à son échéance en 2035, " +
        "plus que son coupon de 4,25 % : elle se négocie sous le pair (100).",
    );
    expect(normalizeSpaces(bondTakeaway(0.0362, "103.500", "0.04", "2030-01-15"))).toContain(
      "moins que son coupon de 4,00 % : elle se négocie au-dessus du pair (100).",
    );
    expect(bondTakeaway(null, "94.437", "0.0425", "2035-11-15")).toBeNull();
  });
});
