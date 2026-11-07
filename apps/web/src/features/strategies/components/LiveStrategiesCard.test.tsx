import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type {
  LiveStrategyDetailResponse,
  LiveStrategyResponse,
} from "@/shared/lib/api/generated/core-api";
import type { FakeHandler } from "@/test/fake-api";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { LiveStrategiesCard } from "./LiveStrategiesCard";

const STRATEGY: LiveStrategyResponse = {
  id: "s1",
  portfolioId: "p1",
  symbol: "KO",
  name: "Momentum",
  currency: "USD",
  allocatedCapital: "1000",
  status: "RUNNING",
  startedAt: "2026-11-02T10:00:00Z",
  stoppedAt: null,
  heldQuantity: "5",
  cash: "499",
  decisionCount: 2,
};

const DETAIL: LiveStrategyDetailResponse = {
  strategy: STRATEGY,
  decisions: [
    {
      id: "d1",
      closeDay: "2026-11-03",
      closePrice: "100",
      action: "BUY",
      reason: "Acheté parce que la variation sur 60 séances est au-dessus de 0 %.",
      orderId: "o1",
      refusal: null,
      decidedAt: "2026-11-04T09:00:00Z",
    },
    {
      id: "d2",
      closeDay: "2026-11-04",
      closePrice: "105",
      action: "SELL",
      reason: "Vendu parce que la clôture a touché le stop-loss de la stratégie.",
      orderId: null,
      refusal: "Ordre refusé. Bloqué : KO",
      decidedAt: "2026-11-05T09:00:00Z",
    },
  ],
  gap: {
    lastDay: "2026-11-04",
    liveValue: "1049",
    backtestValue: "1060",
    liveReturn: 0.049,
    backtestReturn: 0.06,
    gap: -0.011,
    backtestTradeCount: 1,
  },
};

function stub(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    "GET /api/v1/live-strategies": () => jsonResponse(200, [STRATEGY]),
    "GET /api/v1/live-strategies/s1": () => jsonResponse(200, DETAIL),
    ...handlers,
  });
}

describe("mes stratégies en direct (EXT-16)", () => {
  it("le dit quand aucune stratégie ne tourne", async () => {
    stub({ "GET /api/v1/live-strategies": () => jsonResponse(200, []) });

    renderWithQueryClient(<LiveStrategiesCard />);

    expect(await screen.findByText("Aucune stratégie en direct")).toBeVisible();
  });

  it("explique chaque décision, un refus compris, et mesure l'écart au backtest", async () => {
    const user = userEvent.setup();
    stub();
    renderWithQueryClient(<LiveStrategiesCard />);

    await user.click(await screen.findByRole("button", { name: "Suivre Momentum sur KO" }));

    const details = await screen.findByRole("dialog", { name: "Momentum sur KO" });
    expect(await within(details).findByText(/^Acheté parce que/)).toBeVisible();
    expect(within(details).getByText(/Ordre non passé : Ordre refusé/)).toBeVisible();
    expect(within(details).getByText(/de moins que le backtest/)).toBeVisible();
  });

  it("dit qu'arrêter ne vend rien, puis arrête", async () => {
    const user = userEvent.setup();
    const stop = vi.fn<FakeHandler>(() => jsonResponse(200, {}));
    stub({ "POST /api/v1/live-strategies/s1/stop": stop });
    renderWithQueryClient(<LiveStrategiesCard />);
    await user.click(await screen.findByRole("button", { name: "Suivre Momentum sur KO" }));

    expect(await screen.findByText(/Arrêter ne vend rien/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Arrêter la stratégie" }));

    await vi.waitFor(() => {
      expect(stop).toHaveBeenCalledOnce();
    });
  });

  it("n'offre plus d'arrêt quand la stratégie est arrêtée", async () => {
    const user = userEvent.setup();
    const stopped = { ...STRATEGY, status: "STOPPED" as const };
    stub({
      "GET /api/v1/live-strategies": () => jsonResponse(200, [stopped]),
      "GET /api/v1/live-strategies/s1": () =>
        jsonResponse(200, { ...DETAIL, strategy: stopped, gap: null }),
    });
    renderWithQueryClient(<LiveStrategiesCard />);

    expect(await screen.findByText("Arrêtée")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Suivre Momentum sur KO" }));

    expect(await screen.findByText(/l'écart au backtest viendra ensuite/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Arrêter la stratégie" })).not.toBeInTheDocument();
  });
});
