import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TuningStudyResponse } from "@/shared/lib/api/generated/market-engine";
import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { TuningStudyView } from "./TuningStudyView";

const STUDY: TuningStudyResponse = {
  id: "c1b6a7ce-6f2d-4b39-9f2e-0a1d2c3b4e5f",
  createdAt: "2026-11-07T10:00:00Z",
  symbol: "KO",
  currency: "USD",
  templateId: "moving-average-crossover",
  strategyName: "Croisement de moyennes mobiles",
  firstDay: "2021-11-01",
  splitDay: "2025-11-03",
  lastDay: "2026-10-26",
  sources: [
    {
      code: "YAHOO",
      name: "Yahoo Finance",
      url: null,
      licence: "usage personnel",
      retrievedAt: null,
    },
  ],
  isSynthetic: false,
  trialsInStudy: 2,
  totalTrials: 7,
  bestParameters: { fast: 10, slow: 40 },
  parameterLabels: { fast: "Moyenne courte", slow: "Moyenne longue" },
  seen: { sessions: 1008, totalReturn: 0.42, sharpe: 1.6, maxDrawdown: 0.12 },
  unseen: { sessions: 252, totalReturn: -0.03, sharpe: 0.2, maxDrawdown: 0.18 },
  deflatedSharpe: 0.861,
  warning: "Attention : cette stratégie perd plus de la moitié de son Sharpe.",
  trials: [
    { parameters: { fast: 10, slow: 40 }, annualSharpe: 1.6 },
    { parameters: { fast: 5, slow: 20 }, annualSharpe: 0.9 },
  ],
  method: "Réglé sur 80 %, jugé sur 20 %.",
  disclaimer: "Simulation éducative — pas un conseil en investissement.",
};

describe("détecteur de surapprentissage (EXT-14)", () => {
  it("montre côte à côte les séances vues et gardées, et le Sharpe dégonflé", () => {
    stubPlatform({});

    renderWithQueryClient(<TuningStudyView study={STUDY} />);

    const table = screen.getByRole("table", { name: /Séances vues jusqu'au 03\/11\/2025/ });
    expect(within(table).getByRole("row", { name: /Sharpe annualisé/ })).toHaveTextContent(
      /1,60\s*0,20/,
    );
    expect(within(table).getByRole("row", { name: /Rendement/ })).toHaveTextContent(
      /\+42,0\s%\s*-3,0\s%/,
    );
    expect(screen.getByText("86,1 %")).toBeVisible();
    expect(screen.getByText("Moyenne courte 10, Moyenne longue 40")).toBeVisible();
    expect(screen.getByText("7")).toBeVisible();
    expect(screen.getByText("Historique réel")).toBeVisible();
  });

  it("avertit quand le serveur a levé l'alerte", () => {
    stubPlatform({});

    renderWithQueryClient(<TuningStudyView study={STUDY} />);

    expect(screen.getByText("Surapprentissage possible")).toBeVisible();
    expect(screen.getByText(STUDY.warning ?? "")).toBeVisible();
    expect(screen.queryByText("Aucun signe de surapprentissage")).not.toBeInTheDocument();
  });

  it("le dit quand rien n'alerte, et dit qu'un historique est synthétique", () => {
    stubPlatform({});

    renderWithQueryClient(
      <TuningStudyView study={{ ...STUDY, warning: null, isSynthetic: true }} />,
    );

    expect(screen.getByText("Aucun signe de surapprentissage")).toBeVisible();
    expect(screen.getByText("Synthétique")).toBeVisible();
  });
});
