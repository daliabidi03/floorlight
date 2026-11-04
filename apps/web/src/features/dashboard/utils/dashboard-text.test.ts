import { describe, expect, it } from "vitest";

import type { ServiceHealthView } from "@/features/admin/hooks/useServicesHealth";
import { fakePerformance, fakePosition, fakeRiskLight } from "@/test/fake-portfolios";
import { fakeExecution } from "@/test/fake-transactions";

import {
  dayChangeOf,
  heldSymbolsOf,
  liveChangeOf,
  positionsTakeaway,
  riskLightTakeaway,
  servicesTakeaway,
  sessionLines,
  signedAmount,
  spokenChange,
  transactionsTakeaway,
} from "./dashboard-text";

const normalized = (text: string | null) => text?.replace(/[\u202f\u00a0]/g, " ") ?? null;

function service(name: string, state: ServiceHealthView["state"]): ServiceHealthView {
  return { name, role: "", state, version: null, checks: {}, correlationId: null, checkedAt: null };
}

describe("textes du tableau de bord vitrine", () => {
  it("dit la séance en lignes courtes : bourses ouvertes, instruments négociables maintenant", () => {
    const summary = {
      openPlaces: 6,
      totalPlaces: 21,
      tradableNow: 48,
      tradableTotal: 61,
      isScheduleEnforced: true,
    };

    expect(sessionLines(summary)).toEqual([
      "6 bourses ouvertes sur 21",
      "48 instruments négociables maintenant sur 61",
    ]);
    expect(sessionLines({ ...summary, openPlaces: 1, tradableNow: 1 })).toEqual([
      "1 bourse ouverte sur 21",
      "1 instrument négociable maintenant sur 61",
    ]);
    expect(sessionLines({ ...summary, tradableNow: 61, isScheduleEnforced: false })).toEqual([
      "6 bourses ouvertes sur 21",
      "61 instruments négociables maintenant sur 61",
      "horaires de séance ignorés : démonstration",
    ]);
    // Au-delà de mille, le séparateur fr-FR (constaté : « 1056 instruments » dans l'en-tête)
    expect(
      sessionLines({ ...summary, tradableNow: 1056, tradableTotal: 1056 }).map(normalized),
    ).toContain("1 056 instruments négociables maintenant sur 1 056");
  });

  it("prend la variation du jour dans la période « 1 jour » du serveur", () => {
    expect(dayChangeOf(fakePerformance())?.valueChange).toBe("290.00");
    expect(dayChangeOf(fakePerformance({ returns: [] }))).toBeNull();
    expect(dayChangeOf(null)).toBeNull();
  });

  it("la variation suit la valeur en direct : l'en-tête ne se contredit jamais", () => {
    // Courbe : 10 000,00 puis 10 290,00 (+290,00 sur le jour) ; la valeur en direct a bougé depuis
    const performance = fakePerformance();
    const period = dayChangeOf(performance);
    if (period === null) {
      throw new Error("période d'un jour attendue");
    }

    const live = liveChangeOf(period, performance.points, "10305.50", "USD");

    // Départ : 10 290,00 − 290,00 = 10 000,00 ; variation : 10 305,50 − 10 000,00 = +305,50
    expect(live.valueChange).toBe("305.50");
    expect(live.portfolioReturn).toBeCloseTo(0.03055, 10);
    expect(live.startDay).toBe(period.startDay);
    // Sans courbe, la variation du serveur est gardée telle quelle
    expect(liveChangeOf(period, [], "10305.50", "USD")).toEqual(period);
  });

  it("écrit un montant avec son signe, et la variation pour les lecteurs d'écran", () => {
    expect(normalized(signedAmount("290.00", "USD"))).toBe("+290,00 USD");
    expect(normalized(signedAmount("-12.40", "USD"))).toBe("-12,40 USD");
    expect(normalized(spokenChange(0.029))).toBe("hausse de 2,9 %");
    expect(normalized(spokenChange(-0.0125))).toBe("baisse de 1,3 %");
    expect(spokenChange(0)).toBe("stable");
  });

  it("nomme la plus grosse position et compte celles en gain latent", () => {
    const positions = [
      fakePosition({ symbol: "AIR", marketValue: "800.00", unrealizedPnl: "-20.00" }),
      fakePosition({ symbol: "KO", marketValue: "1120.00", unrealizedPnl: "120.00" }),
      fakePosition({ symbol: "EURUSD", marketValue: null, unrealizedPnl: null }),
    ];

    expect(normalized(positionsTakeaway(positions, "USD"))).toBe(
      "KO est votre plus grosse position (1 120,00 USD) ; 1 position sur 3 en gain latent.",
    );
    expect(positionsTakeaway([], "USD")).toBeNull();
  });

  it("résume les dernières exécutions : la plus récente, achats et ventes", () => {
    const items = [
      fakeExecution({
        side: "SELL",
        symbol: "KO",
        quantity: "4",
        executedAt: "2026-10-28T13:05:00Z",
      }),
      fakeExecution(),
      fakeExecution(),
    ];

    expect(normalized(transactionsTakeaway(items, "Africa/Tunis"))).toBe(
      "dernière exécution : vente de 4 KO le 28/10/2026 14:05 ; 2 achats et 1 vente parmi les 3 dernières.",
    );
    expect(transactionsTakeaway([], "Africa/Tunis")).toBeNull();
  });

  it("dit la couleur du feu du portefeuille en langage simple", () => {
    expect(riskLightTakeaway(fakeRiskLight({ light: "GREEN", score: 45 }))).toBe(
      "votre portefeuille est loin de ses limites (score 45 sur 100).",
    );
    expect(riskLightTakeaway(fakeRiskLight())).toMatch(/^une limite dépasse son seuil/);
    expect(riskLightTakeaway(fakeRiskLight({ light: "RED", score: 100 }))).toBe(
      "une limite est à son seuil de blocage ou au-delà (score 100 sur 100) : un ordre qui l'alourdit sera refusé.",
    );
  });

  it("retrouve les positions qu'un titre concerne, dans l'ordre des positions", () => {
    const article = { symbols: ["AIR", "KO", "JPM"] } as Parameters<typeof heldSymbolsOf>[0];

    expect(heldSymbolsOf(article, ["KO", "EURUSD", "AIR"])).toEqual(["KO", "AIR"]);
  });

  it("compte les services qui répondent et nomme les autres, une fois la vérification faite", () => {
    expect(servicesTakeaway([service("gateway", "up"), service("core-api", "up")])).toBe(
      "2 services sur 2 répondent.",
    );
    expect(servicesTakeaway([service("gateway", "up"), service("risk-lab", "down")])).toBe(
      "1 service sur 2 répond ; à vérifier : risk-lab.",
    );
    expect(servicesTakeaway([service("gateway", "checking")])).toBeNull();
  });
});
