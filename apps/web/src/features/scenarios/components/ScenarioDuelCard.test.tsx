import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { ScenarioDuelResponse } from "@/shared/lib/api/generated/ai-service";
import type { FakeHandler } from "@/test/fake-api";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { ScenarioDuelCard } from "./ScenarioDuelCard";

const ROUTE = "/api/v1/ai/scenario-duels";
const DUEL: ScenarioDuelResponse = {
  runId: "r1",
  title: "La crise de 2008",
  currency: "USD",
  capital: 100_000,
  firstDay: "2008-08-29",
  lastDay: "2008-11-20",
  standings: [
    { rank: 1, name: "Vous", finalValue: 103_000, totalReturn: 0.03 },
    { rank: 2, name: "L'agent PPO", finalValue: 101_000, totalReturn: 0.01 },
    { rank: 3, name: "Investisseur passif", finalValue: 80_000, totalReturn: -0.2 },
  ],
  debrief: ["Vous battez L'agent PPO de 2,0 points."],
  algorithm: "PPO",
  seed: 7,
  trainingSteps: 40_000,
  trainLastDay: "2008-08-28",
  maxDrawdown: 0.05,
  trades: [
    {
      day: "2008-09-15",
      close: 1192.7,
      action: "Vendre",
      confidence: 0.81,
      why: "Surtout la volatilité.",
    },
  ],
  method: "L'agent apprend sur les seules séances d'avant la crise.",
  disclaimer: "Simulation éducative — pas un conseil en investissement.",
};

function stub(handlers: Record<string, FakeHandler>) {
  return stubPlatform(handlers);
}

describe("duel contre l'agent (EXT-02)", () => {
  it("donne le classement, le débriefing et les décisions expliquées", async () => {
    stub({ [`GET ${ROUTE}/r1`]: () => jsonResponse(200, DUEL) });

    renderWithQueryClient(<ScenarioDuelCard runId="r1" />);

    expect(await screen.findByText("Vous battez L'agent PPO de 2,0 points.")).toBeVisible();
    expect(screen.getByRole("table", { name: "Classement du duel" })).toHaveTextContent(
      /1\s*Vous\s*\+3,0\s%/,
    );
    expect(screen.getByText(/Simulation éducative/)).toBeVisible();
  });

  it("écrit le nombre de pas d'entraînement à la française (EXT-241, partie D)", async () => {
    stub({ [`GET ${ROUTE}/r1`]: () => jsonResponse(200, DUEL) });

    renderWithQueryClient(<ScenarioDuelCard runId="r1" />);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Comment ce duel est joué" }));
    expect(screen.getByText(/40\s000 pas d'entraînement/)).toBeVisible();
  });

  it("propose de défier l'agent tant que le duel n'est pas joué", async () => {
    stub({ [`GET ${ROUTE}/r1`]: () => jsonResponse(200, null) });

    renderWithQueryClient(<ScenarioDuelCard runId="r1" />);

    expect(await screen.findByRole("button", { name: "Défier l'agent" })).toBeVisible();
  });

  it("dit pourquoi le duel est refusé", async () => {
    const user = userEvent.setup();
    stub({
      [`GET ${ROUTE}/r1`]: () => jsonResponse(200, null),
      [`POST ${ROUTE}`]: () =>
        jsonResponse(422, { status: 422, detail: "Terminez d'abord la partie." }),
    });
    renderWithQueryClient(<ScenarioDuelCard runId="r1" />);

    await user.click(await screen.findByRole("button", { name: "Défier l'agent" }));

    expect(await screen.findByText("Terminez d'abord la partie.")).toBeVisible();
  });
});
