import { describe, expect, it } from "vitest";

import { formatRate } from "@/shared/i18n/format";
import { fakeRiskSnapshot } from "@/test/fake-portfolios";

import { changeText, lastOrderTakeaway, orderLabel } from "./risk-snapshot";

function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

const share = (value: string) => formatRate(value, 1);

describe("Effet d'une exécution sur le risque (RSK-04)", () => {
  it("écrit l'ordre exécuté", () => {
    expect(orderLabel(fakeRiskSnapshot())).toBe("Achat de 10 AAPL");
    expect(orderLabel(fakeRiskSnapshot({ side: "SELL", quantity: "2.5" }))).toBe(
      "Vente de 2,5 AAPL",
    );
  });

  it("montre un indicateur avant → après", () => {
    const snapshot = fakeRiskSnapshot();

    expect(normalizeSpaces(changeText(snapshot, snapshot.exposure, share))).toBe("0,0 % → 10,0 %");
  });

  it("dit « aucune » quand tout était en liquidités, « non mesurée » sinon", () => {
    const fromCash = fakeRiskSnapshot();
    const unmeasured = fakeRiskSnapshot({
      exposure: { before: "0.100000", after: "0.200000" },
      volatility: { before: null, after: null },
    });

    expect(normalizeSpaces(changeText(fromCash, fromCash.volatility, share))).toBe(
      "aucune → 15,0 %",
    );
    expect(changeText(unmeasured, unmeasured.volatility, share)).toBe("non mesurée → non mesurée");
  });

  it("dit si le dernier ordre augmente ou réduit la VaR", () => {
    expect(normalizeSpaces(lastOrderTakeaway(fakeRiskSnapshot(), "USD"))).toBe(
      "votre dernier ordre (achat de 10 AAPL) augmente le risque du portefeuille : sa VaR 95 % à 1 jour passe de 0,00 USD à 120,00 USD.",
    );
    const sale = fakeRiskSnapshot({
      side: "SELL",
      exposure: { before: "0.100010", after: "0.000000" },
      varAmount: { before: "120.00", after: null },
    });
    expect(normalizeSpaces(lastOrderTakeaway(sale, "USD"))).toBe(
      "votre dernier ordre (vente de 10 AAPL) réduit le risque du portefeuille : sa VaR 95 % à 1 jour passe de 120,00 USD à 0,00 USD.",
    );
  });

  it("le dit aussi quand la VaR ne change pas ou n'a pas pu être mesurée", () => {
    const unchanged = fakeRiskSnapshot({
      exposure: { before: "0.100000", after: "0.100000" },
      varAmount: { before: "120.00", after: "120.00" },
    });
    expect(normalizeSpaces(lastOrderTakeaway(unchanged, "USD"))).toBe(
      "votre dernier ordre (achat de 10 AAPL) ne change pas la VaR 95 % à 1 jour du portefeuille (120,00 USD).",
    );
    const unmeasured = fakeRiskSnapshot({ varAmount: { before: null, after: null } });
    expect(normalizeSpaces(lastOrderTakeaway(unmeasured, "USD"))).toBe(
      "votre dernier ordre (achat de 10 AAPL) fait passer la part placée sur les marchés de 0,0 % à 10,0 % ; sa VaR n'a pas pu être mesurée (historique trop court ou calcul indisponible).",
    );
  });
});
