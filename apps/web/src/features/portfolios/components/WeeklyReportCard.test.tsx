import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { WeeklyReportCard } from "./WeeklyReportCard";

const ROUTE = "POST /api/v1/portfolios/p1/weekly-report";

describe("rapport de la semaine (EXT-12)", () => {
  it("dit pourquoi un portefeuille trop récent n'a pas encore de rapport", async () => {
    const user = userEvent.setup();
    stubPlatform({
      [ROUTE]: () =>
        jsonResponse(422, {
          status: 422,
          code: "PORTFOLIO_TOO_RECENT",
          detail: "Son premier rapport arrivera lundi prochain.",
        }),
    });
    renderWithQueryClient(<WeeklyReportCard portfolioId="p1" />);

    await user.click(screen.getByRole("button", { name: "Télécharger le dernier rapport" }));

    expect(await screen.findByText("Pas encore de rapport")).toBeVisible();
    expect(screen.getByText("Son premier rapport arrivera lundi prochain.")).toBeVisible();
  });

  it("le dit quand le rapport est indisponible", async () => {
    const user = userEvent.setup();
    stubPlatform({
      [ROUTE]: () => jsonResponse(503, { status: 503, detail: "Réessayez dans un instant." }),
    });
    renderWithQueryClient(<WeeklyReportCard portfolioId="p1" />);

    await user.click(screen.getByRole("button", { name: "Télécharger le dernier rapport" }));

    expect(await screen.findByText("Rapport indisponible")).toBeVisible();
  });
});
