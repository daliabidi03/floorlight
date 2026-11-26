import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { currentChart } from "@/test/fake-chart";
import { marketHandlers } from "@/test/fake-market";
import { fakePerformance, fakePortfolio } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function showPerformance(performance: FakeHandler) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/protections": () => jsonResponse(200, []),
    [`GET ${ROUTE}/performance`]: performance,
  });
  await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
}

async function findPerformanceCard(): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name: "Performance" });
  const card = heading.closest("section");
  if (card === null) {
    throw new Error("carte « Performance » introuvable");
  }
  return card;
}

describe("Performance du portefeuille (UI-05)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre la courbe face à l'indice, les rendements par période et le P&L", async () => {
    await showPerformance(() => jsonResponse(200, fakePerformance()));

    const card = await findPerformanceCard();
    const table = await within(card).findByRole("table", {
      name: "Rendement du portefeuille et de l'indice par période",
    });
    const rows = within(table).getAllByRole("row");
    expect(rows.map((row) => normalizeSpaces(row.textContent))).toEqual([
      expect.stringContaining("Portefeuille"),
      "1 jour+2,9 %+2,0 %",
      // Le mois, plus long que le portefeuille, n'est pas répété (EXT-242)
      "Depuis l'ouverture+2,9 %+2,0 %",
    ]);
    // Un gain ou une perte porte son signe, sa flèche et sa couleur (passe de design 3)
    expect(normalizeSpaces(card.textContent)).toContain("P&L réalisé+39,10 USD");
    expect(normalizeSpaces(card.textContent)).toContain("P&L latent-12,40 USD");
    // L'écart à l'indice est derrière ⓘ, la phrase visible garde les deux rendements (EXT-87)
    expect(normalizeSpaces(card.textContent)).toContain(
      "votre portefeuille fait +2,9 %, contre +2,0 % pour le S&P 500.",
    );
    expect(within(card).getByRole("button", { name: /C'est quoi : À retenir/ })).toBeVisible();
    expect(within(card).getByText("Synthétique")).toBeInTheDocument();
    // Deux lignes : portefeuille pleine, indice en tirets, sur les jours reçus
    const chart = currentChart();
    expect(chart.series).toHaveLength(2);
    expect(chart.series[0]?.data).toEqual([
      { time: "2026-10-27", value: 10000 },
      { time: "2026-10-28", value: 10290 },
    ]);
    expect(chart.series[1]?.options[0]).toMatchObject({ lineStyle: 2 });
  });

  it("dit « pas encore de cours » pour l'indice qui n'a pas coté aujourd'hui, jamais 0,00 % (AUD-23)", async () => {
    const performance = fakePerformance();
    await showPerformance(() =>
      jsonResponse(200, {
        ...performance,
        returns: performance.returns.map((found) =>
          found.period === "ONE_DAY" ? { ...found, benchmarkReturn: null } : found,
        ),
      }),
    );

    const card = await findPerformanceCard();
    const table = await within(card).findByRole("table", {
      name: "Rendement du portefeuille et de l'indice par période",
    });
    const oneDay = within(table).getAllByRole("row")[1];
    expect(normalizeSpaces(oneDay?.textContent ?? null)).toBe("1 jour+2,9 %pas encore de cours");
  });

  it("explique l'absence de courbe tant qu'aucune clôture n'est connue", async () => {
    await showPerformance(() =>
      jsonResponse(200, fakePerformance({ points: [], benchmarkPoints: [] })),
    );

    const card = await findPerformanceCard();

    expect(await within(card).findByText("Pas encore de courbe")).toBeInTheDocument();
  });

  it("attend le deuxième jour pour dessiner la courbe", async () => {
    await showPerformance(() =>
      jsonResponse(
        200,
        fakePerformance({
          points: [{ day: "2026-10-28", value: "10000.00" }],
          benchmarkPoints: [{ day: "2026-10-28", value: "10000.00" }],
        }),
      ),
    );

    const card = await findPerformanceCard();

    expect(await within(card).findByText(/Une seule journée pour l'instant/)).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).toContain("son rendement part du 27/10/2026");
  });

  it("propose de réessayer si le calcul est indisponible", async () => {
    const performance = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail:
            "Le calcul de la performance est indisponible pour le moment : réessayez dans un instant.",
          code: "PERFORMANCE_UNAVAILABLE",
        }),
      )
      .mockReturnValue(jsonResponse(200, fakePerformance()));
    await showPerformance(performance);
    const user = userEvent.setup();

    const card = await findPerformanceCard();
    await within(card).findByText(/Le calcul de la performance est indisponible/, undefined, {
      timeout: 5000,
    });
    await user.click(within(card).getByRole("button", { name: "Réessayer" }));

    expect(
      await within(card).findByRole("table", {
        name: "Rendement du portefeuille et de l'indice par période",
      }),
    ).toBeInTheDocument();
  });
});
