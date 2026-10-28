import { describe, expect, it } from "vitest";

import { FAKE_MACRO_INDICATORS, fakeMacroIndicator } from "@/test/fake-market";

import {
  formatMacroValue,
  formatPeriod,
  formatPeriodLong,
  formatPointChange,
  macroTakeaway,
  macroTrend,
} from "./macro";

/** Espaces insécables (fines ou non, selon la version d'ICU) → espaces simples. */
function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("Indicateurs macroéconomiques : affichage (UI-06)", () => {
  it("écrit en pourcentage les taux décimaux : un taux directeur en entier, le reste au dixième", () => {
    expect(normalizeSpaces(formatMacroValue("POLICY_RATE", 0.03875))).toBe("3,875 %");
    expect(normalizeSpaces(formatMacroValue("POLICY_RATE", 0.025))).toBe("2,50 %");
    expect(normalizeSpaces(formatMacroValue("POLICY_RATE", 0))).toBe("0,00 %");
    expect(normalizeSpaces(formatMacroValue("INFLATION", 0.03396548))).toBe("3,4 %");
    expect(normalizeSpaces(formatMacroValue("GDP_GROWTH", 0.00488933))).toBe("0,5 %");
  });

  it("écrit l'écart décimal en points de pourcentage, avec son signe (F-MAC-01)", () => {
    expect(formatPointChange("POLICY_RATE", 0.0025)).toBe("+0,25\u00a0pt");
    expect(formatPointChange("UNEMPLOYMENT", -0.002)).toBe("-0,2\u00a0pt");
    // -0,034 point s'affiche « 0,0 » : pas de signe, et la tendance est stable
    expect(formatPointChange("UNEMPLOYMENT", -0.00034147)).toBe("0,0\u00a0pt");
    expect(macroTrend("UNEMPLOYMENT", -0.00034147)).toBe("stable");
    expect(macroTrend("INFLATION", 0.00305703)).toBe("up");
    expect(macroTrend("POLICY_RATE", -0.0025)).toBe("down");
  });

  it("arrondit un écart négatif comme un écart positif (moitié éloignée de zéro)", () => {
    // 2,50 % - 3,875 % = -1,375 point : « -1,38 pt », comme « +1,38 pt » dans l'autre sens
    expect(formatPointChange("POLICY_RATE", -0.01375)).toBe("-1,38\u00a0pt");
    expect(formatPointChange("POLICY_RATE", 0.01375)).toBe("+1,38\u00a0pt");
    expect(macroTrend("INFLATION", -0.0005)).toBe("down");
    expect(macroTrend("INFLATION", 0.0005)).toBe("up");
  });

  it("écrit les périodes mensuelles, trimestrielles et annuelles", () => {
    expect(formatPeriod("2026-09")).toBe("sept. 2026");
    expect(formatPeriod("2026-Q2")).toBe("T2 2026");
    expect(formatPeriod("2025")).toBe("2025");
    expect(formatPeriodLong("2026-09")).toBe("septembre 2026");
    expect(formatPeriodLong("2026-Q1")).toBe("1er trimestre 2026");
    expect(formatPeriodLong("2026-Q2")).toBe("2e trimestre 2026");
  });

  it("résume les décisions de taux du dernier mois publié", () => {
    expect(macroTakeaway(FAKE_MACRO_INDICATORS)).toBe(
      "En septembre 2026, 3 banques centrales sur 5 ont relevé leur taux directeur : " +
        "la Fed (+0,25\u00a0pt), la BCE (+0,25\u00a0pt) et la Banque du Japon (+0,25\u00a0pt).",
    );
  });

  it("accorde la phrase pour une seule banque centrale et pour des décisions opposées", () => {
    const cut = fakeMacroIndicator("GB", "POLICY_RATE", { change: -0.0025 });
    const hike = fakeMacroIndicator("US", "POLICY_RATE", { change: 0.0025 });
    const hold = fakeMacroIndicator("CH", "POLICY_RATE", { change: 0 });

    expect(macroTakeaway([cut, hold])).toBe(
      "En septembre 2026, 1 banque centrale sur 2 a baissé son taux directeur : " +
        "la Banque d'Angleterre (-0,25\u00a0pt).",
    );
    expect(macroTakeaway([cut, hike, hold])).toContain(
      "2 banques centrales sur 3 ont changé leur taux directeur",
    );
    expect(macroTakeaway([hold])).toBe(
      "En septembre 2026, aucune banque centrale n'a changé son taux directeur.",
    );
  });

  it("ne dit rien sans taux directeur", () => {
    expect(macroTakeaway([fakeMacroIndicator("US", "INFLATION")])).toBeNull();
  });
});
