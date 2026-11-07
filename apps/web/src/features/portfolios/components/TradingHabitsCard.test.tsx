import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { TradingHabitsCard } from "./TradingHabitsCard";

const ROUTE = "GET /api/v1/portfolios/p1/debrief";
const HABITS = {
  reviewedPositions: 6,
  overtrading: { verdict: "DETECTED", feeShare: 0.4, busiestWeek: 3 },
  disposition: { verdict: "NOT_DETECTED", gainHours: 5, lossHours: 6, gains: 3, losses: 3 },
  missingStopLoss: { verdict: "NOT_ENOUGH_DATA", unprotectedShare: 0 },
};

describe("vos habitudes de trading (EXT-03)", () => {
  it("écrit chaque verdict en toutes lettres, avec le chiffre qui le fonde", async () => {
    stubPlatform({ [ROUTE]: () => jsonResponse(200, { positions: [], habits: HABITS }) });

    renderWithQueryClient(<TradingHabitsCard portfolioId="p1" />);

    expect(await screen.findByText("À surveiller")).toBeVisible();
    expect(screen.getByText("Rien à signaler")).toBeVisible();
    expect(screen.getByText("Pas encore assez de positions")).toBeVisible();
    expect(screen.getByText(/40\s%\sdes gains avant frais/)).toBeVisible();
  });

  it("invite à fermer une première position quand il n'y a rien à lire", async () => {
    stubPlatform({
      [ROUTE]: () =>
        jsonResponse(200, { positions: [], habits: { ...HABITS, reviewedPositions: 0 } }),
    });

    renderWithQueryClient(<TradingHabitsCard portfolioId="p1" />);

    expect(await screen.findByText("Aucune position fermée pour l'instant")).toBeVisible();
  });

  it("le dit quand le coach ne répond pas", async () => {
    stubPlatform({
      [ROUTE]: () => jsonResponse(503, { status: 503, detail: "Service indisponible" }),
    });

    renderWithQueryClient(<TradingHabitsCard portfolioId="p1" />);

    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeVisible();
  });
});
