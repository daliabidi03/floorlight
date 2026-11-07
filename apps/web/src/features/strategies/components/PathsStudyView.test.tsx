import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PathsStudyResponse } from "@/shared/lib/api/generated/market-engine";
import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { PathsStudyView } from "./PathsStudyView";

const STUDY: PathsStudyResponse = {
  id: "a7c3ef3e-5a39-4dd1-9a33-2f1c6b7d8e90",
  createdAt: "2026-11-07T10:00:00Z",
  symbol: "KO",
  currency: "USD",
  strategyName: "Momentum",
  paths: 200,
  seed: 20261107,
  days: ["2026-10-23", "2026-10-26"],
  sources: [
    {
      code: "YAHOO",
      name: "Yahoo Finance",
      url: null,
      licence: "usage personnel",
      retrievedAt: null,
    },
  ],
  low: [9_800, 9_500],
  median: [10_000, 10_300],
  high: [10_200, 11_000],
  actual: [10_050, 10_800],
  returns: [
    { low: -0.05, high: 0, share: 0.25 },
    { low: 0, high: 0.1, share: 0.75 },
  ],
  drawdowns: [
    { low: 0, high: 0.1, share: 0.6 },
    { low: 0.1, high: 0.2, share: 0.4 },
  ],
  actualReturn: 0.08,
  actualRank: 0.88,
  sentence: "Neuf chemins sur dix finissent entre -5 % et +10 %.",
  method: "Blocs de 20 séances réelles tirés au hasard.",
  disclaimer: "Simulation éducative — pas un conseil en investissement.",
};

describe("éventail des chemins (EXT-15)", () => {
  it("nomme ses centiles et marque les chemins comme synthétiques", () => {
    stubPlatform({});

    renderWithQueryClient(<PathsStudyView study={STUDY} />);

    expect(
      screen.getByRole("heading", { name: /200 chemins possibles pour Momentum/ }),
    ).toBeVisible();
    expect(screen.getAllByText("Synthétique")).toHaveLength(3);
    expect(screen.getByText(/Neuf chemins sur dix/)).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "5e centile", hidden: true })).toBeDefined();
    expect(screen.getByRole("columnheader", { name: "95e centile", hidden: true })).toBeDefined();
  });

  it("montre la distribution des rendements et celle des baisses", () => {
    stubPlatform({});

    renderWithQueryClient(<PathsStudyView study={STUDY} />);

    expect(screen.getByRole("heading", { name: "Rendement final de chaque chemin" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Pire baisse de chaque chemin" })).toBeVisible();
    expect(screen.getByText(/le backtest réel a fait \+8,0\s%/)).toBeVisible();
  });
});
