import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { fakePosition } from "@/test/fake-portfolios";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { IslamicScreeningCard } from "./IslamicScreeningCard";

const POSITIONS = "GET /api/v1/portfolios/p1/positions";
const SCREENING = "POST /api/v1/market/islamic-screening";

describe("conformité islamique (EXT-05)", () => {
  it("donne un verdict par position, et ne conclut pas sans bilan", async () => {
    stubPlatform({
      [POSITIONS]: () => jsonResponse(200, [fakePosition()]),
      [SCREENING]: () =>
        jsonResponse(200, {
          instruments: [
            {
              symbol: "KO",
              name: "Coca-Cola",
              verdict: "COMPLIANT",
              reason: "Activité et bilan dans les seuils.",
              debtShare: 0.2,
              cashShare: 0.1,
              fiscalYear: 2025,
            },
            {
              symbol: "AAPL",
              name: "Apple",
              verdict: "NOT_ASSESSED",
              reason: "Pas de bilan assez récent dans la base.",
              debtShare: null,
              cashShare: null,
              fiscalYear: null,
            },
          ],
          maxDebtShare: "0.30",
          maxCashShare: "0.30",
          maxNonCompliantRevenueShare: "0.05",
          notice: "Filtre pédagogique inspiré de la norme 21 de l'AAOIFI.",
          assumption: "Hypothèse à valider par l'encadrant",
        }),
    });

    renderWithQueryClient(<IslamicScreeningCard portfolioId="p1" />);

    const table = await screen.findByRole("table", { name: /Filtre de conformité/ });
    expect(within(table).getByRole("row", { name: /KO/ })).toHaveTextContent(/Conforme.*20,0\s%/);
    expect(within(table).getByRole("row", { name: /AAPL/ })).toHaveTextContent(/Non évalué.*—/);
    expect(
      screen.getByText(/sous 30\s% et 30\s% de la capitalisation, revenus non conformes sous 5\s%/),
    ).toBeVisible();
    expect(screen.getByText("Hypothèse à valider par l'encadrant")).toBeVisible();
  });

  it("le dit quand il n'y a rien à filtrer", async () => {
    stubPlatform({ [POSITIONS]: () => jsonResponse(200, []) });

    renderWithQueryClient(<IslamicScreeningCard portfolioId="p1" />);

    expect(await screen.findByText("Aucune position à filtrer")).toBeVisible();
  });
});
