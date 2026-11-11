import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { BacktestGuide } from "./BacktestGuide";

const GUIDE = {
  steps: [
    { title: "L'historique", tool: "market-engine : bougies d'un jour", text: "Les clôtures." },
    { title: "Les ordres", tool: "Le modèle d'exécution", text: "À l'ouverture suivante." },
  ],
  metrics: [
    {
      code: "sharpeRatio",
      label: "Ratio de Sharpe",
      glossaryCode: "sharpe-ratio",
      how: "(Rendement moyen annualisé − taux sans risque de 0) ÷ volatilité annualisée.",
      meaning: "Le rendement obtenu par unité de risque.",
      formula: "F-RSK-05",
    },
  ],
};

describe("comment un résultat de backtest est obtenu (EXT-77)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ne lit le guide qu'à l'ouverture, puis montre la chaîne et chaque mesure", async () => {
    const guide = vi.fn(() => jsonResponse(200, GUIDE));
    stubPlatform({ "GET /api/v1/market/backtest-guide": guide });
    renderWithQueryClient(<BacktestGuide />);
    const user = userEvent.setup();

    expect(guide).not.toHaveBeenCalled();
    await user.click(screen.getByText("Comment ce résultat est obtenu"));

    const chain = await screen.findByRole("list", {
      name: "Le calcul d'un backtest, étape par étape",
    });
    expect(chain).toHaveTextContent("Le modèle d'exécution. À l'ouverture suivante.");
    const row = screen.getByRole("listitem", { name: "Ratio de Sharpe" });
    expect(row).toHaveTextContent("F-RSK-05");
    expect(
      within(row).getByRole("button", { name: "C'est quoi : Ratio de Sharpe ?" }),
    ).toBeVisible();
  });
});
