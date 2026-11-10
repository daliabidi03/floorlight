import { describe, expect, it } from "vitest";

import type { LiveQuote } from "@/features/markets/api/quote-store";
import type { QuoteResponse, RiskAlertResponse } from "@/shared/lib/api/generated/core-api";
import type { EconomicEventResponse } from "@/shared/lib/api/generated/market-engine";
import { fakePosition, fakeRiskAlert } from "@/test/fake-portfolios";

import { type BriefingFacts, briefingItems } from "./briefing";

const NOW = new Date("2026-11-06T10:00:00Z");
const normalized = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

function live(symbol: string, changeRatio: string, source = "REAL_DELAYED"): LiveQuote {
  return { quote: { symbol, changeRatio, source } as QuoteResponse, move: "unchanged" };
}

const EVENT: EconomicEventResponse = {
  source: "ECB_CALENDAR",
  zone: "EA",
  category: "CENTRAL_BANK",
  title: "Monetary policy meeting",
  day: "2026-11-12",
  startsAt: "2026-11-12T13:15:00Z",
  isTentative: false,
};

function facts(changes: Partial<BriefingFacts> = {}): BriefingFacts {
  return {
    portfolioId: "p1",
    alerts: [],
    sinceVisit: null,
    positions: [],
    quotes: {},
    events: [],
    recommendationAt: null,
    riskLight: null,
    now: NOW,
    timezone: "UTC",
    ...changes,
  };
}

describe("ce qui compte maintenant", () => {
  it("sans aucun fait, ne dit rien", () => {
    expect(briefingItems(facts())).toEqual([]);
  });

  it("met d'abord les alertes ouvertes et non lues, avec le lien vers le portefeuille", () => {
    const open: RiskAlertResponse = fakeRiskAlert({ message: "Concentration sur KO : 41 %." });
    const read = fakeRiskAlert({ id: "lue", acknowledgedAt: "2026-11-05T10:00:00Z" });

    const [item] = briefingItems(
      facts({ alerts: [read, open], events: [EVENT], recommendationAt: "2026-11-05T10:00:00Z" }),
    );

    expect(item).toMatchObject({
      key: "alert",
      lead: "1 alerte",
      text: "Concentration sur KO : 41 %.",
      tone: "alert",
      action: { to: "/portfolios/p1" },
    });
  });

  it("dit ce qui a changé depuis la visite précédente, signe et devise compris", () => {
    const [item] = briefingItems(
      facts({
        sinceVisit: {
          previousVisitAt: "2026-11-05T21:04:00Z",
          valueChange: "120.40",
          referenceCurrency: "USD",
          tradeCount: 3,
        },
      }),
    );

    expect(normalized(item?.lead ?? "")).toBe("+120,40 USD");
    expect(normalized(item?.text ?? "")).toBe(
      "depuis votre visite du 05/11/2026 21:04, 3 ordres exécutés.",
    );
    expect(item?.tone).toBe("gain");
  });

  it("n'annonce rien à la toute première visite", () => {
    const items = briefingItems(
      facts({
        sinceVisit: {
          previousVisitAt: null,
          valueChange: "0",
          referenceCurrency: "USD",
          tradeCount: 0,
        },
      }),
    );

    expect(items).toEqual([]);
  });

  it("choisit la position qui bouge le plus, sur ses seuls cours réels", () => {
    const [item] = briefingItems(
      facts({
        positions: [
          fakePosition({ symbol: "KO" }),
          fakePosition({ symbol: "AIR" }),
          fakePosition({ symbol: "BIAT" }),
        ],
        quotes: {
          KO: live("KO", "-0.0321"),
          AIR: live("AIR", "0.012"),
          BIAT: live("BIAT", "0.09", "SIMULATED"),
        },
      }),
    );

    expect(item?.subject).toBe("KO");
    expect(normalized(item?.lead ?? "")).toBe("-3,21 %");
    expect(item?.tone).toBe("loss");
    expect(item?.action.to).toBe("/markets/KO");
  });

  it("annonce la prochaine échéance à venir, jamais une passée", () => {
    const past = { ...EVENT, day: "2026-11-01", startsAt: "2026-11-01T13:15:00Z" };

    const [item] = briefingItems(facts({ events: [past, EVENT] }));

    expect(normalized(item?.lead ?? "")).toBe("12/11/2026 13:15");
    expect(item?.action.to).toBe("/markets#economie");
  });

  it("dit le feu de risque, sauf quand une alerte ouverte le dit déjà", () => {
    const riskLight = { light: "ORANGE", score: 72 } as const;

    const [calm] = briefingItems(facts({ riskLight }));
    const withAlert = briefingItems(facts({ riskLight, alerts: [fakeRiskAlert()] }));

    expect(calm).toMatchObject({
      key: "risk",
      lead: "Feu orange",
      text: "score de risque de 72 sur 100.",
      tone: "alert",
    });
    expect(withAlert.map((item) => item.key)).not.toContain("risk");
  });

  it("propose de demander un rééquilibrage à qui a des positions et aucune proposition", () => {
    const [item] = briefingItems(facts({ positions: [fakePosition()] }));

    expect(item).toMatchObject({ key: "recommendation", action: { label: "Demander" } });
  });

  it("signale une proposition de rééquilibrage disponible", () => {
    const [item] = briefingItems(facts({ recommendationAt: "2026-11-05T10:00:00Z" }));

    expect(item).toMatchObject({ key: "recommendation", lead: "Proposition prête" });
  });
});
