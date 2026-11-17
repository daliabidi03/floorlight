import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { useToastStore } from "@/shared/ui/toast-store";
import { FAKE_COMPETITION_PORTFOLIO } from "@/test/fake-arena";
import { fakeOverviewItem } from "@/test/fake-home";
import { marketHandlers } from "@/test/fake-market";
import {
  fakeAllocation,
  fakeJournalLine,
  fakePortfolio,
  fakePosition,
  fakeRisk,
} from "@/test/fake-portfolios";
import { emitRealtime } from "@/test/fake-realtime";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio({
  cash: "82000.00",
  totalValue: "82000.00",
  profitSinceStart: "-18000.00",
});
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
}

describe("Un portefeuille (UI-03, TRD-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre la valeur, le gain signé, les liquidités et le journal du plus récent au plus ancien", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
      [`GET ${ROUTE}/transactions`]: () =>
        jsonResponse(200, [
          fakeJournalLine(),
          fakeJournalLine({
            id: "bbbbbbbb-0000-0000-0000-000000000002",
            kind: "FEE",
            amount: "-18000.00",
            cashAfter: "82000.00",
            description: "Frais",
            occurredAt: "2026-10-28T10:00:00Z",
          }),
        ]),
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    expect(await screen.findByRole("heading", { name: "Croissance" })).toBeInTheDocument();
    const indicators = normalizeSpaces(
      screen.getByRole("region", { name: "Indicateurs du portefeuille" }).textContent,
    );
    expect(indicators).toContain("Valeur totale");
    expect(indicators).toContain("82 000,00 USD");
    expect(indicators).toContain("-18 000,00 USD");
    expect(indicators).toContain("-18,00 %du capital initial");
    const rows = within(
      await screen.findByRole("table", { name: "Journal des mouvements de liquidités" }),
    ).getAllByRole("row");
    expect(normalizeSpaces(rows[1]?.textContent ?? null)).toContain("Frais-18 000,00 USD");
    expect(normalizeSpaces(rows[2]?.textContent ?? null)).toContain(
      "Capital initial+100 000,00 USD",
    );
    // Un flux de trésorerie n'est ni un gain ni une perte : le signe, sans vert ni rouge
    const feeRow = rows[1];
    if (feeRow === undefined) throw new Error("ligne des frais absente");
    const fee = within(feeRow).getByText(/-18\s000,00\sUSD/);
    expect(fee).not.toHaveClass("text-loss-text");
  });

  it("réinitialise après confirmation, puis relit le portefeuille, ses positions, sa répartition et son risque", async () => {
    const reset = vi.fn<FakeHandler>(() =>
      jsonResponse(200, fakePortfolio({ resetAt: "2026-10-28T11:00:00Z" })),
    );
    const read = vi.fn<FakeHandler>(() => jsonResponse(200, PORTFOLIO));
    const readPositions = vi.fn<FakeHandler>(() => jsonResponse(200, [fakePosition()]));
    const readAllocation = vi.fn<FakeHandler>(() => jsonResponse(200, fakeAllocation()));
    const readRisk = vi.fn<FakeHandler>(() => jsonResponse(200, fakeRisk()));
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [`GET ${ROUTE}`]: read,
      [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, [fakeJournalLine()]),
      [`GET ${ROUTE}/positions`]: readPositions,
      [`GET ${ROUTE}/allocation`]: readAllocation,
      [`GET ${ROUTE}/risk`]: readRisk,
      "GET /api/v1/protections": () => jsonResponse(200, []),
      [`POST ${ROUTE}/reset`]: reset,
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
    const user = userEvent.setup();

    await screen.findByRole("table", { name: /Risque de chaque position/ });
    const readsBefore = [readPositions, readAllocation, readRisk].map(
      (spy) => spy.mock.calls.length,
    );
    await user.click(await screen.findByRole("button", { name: "Réinitialiser" }));
    const dialog = await screen.findByRole("dialog", { name: "Réinitialiser « Croissance » ?" });
    expect(normalizeSpaces(dialog.textContent)).toContain("repart de 100 000,00 USD");
    expect(reset).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Oui, réinitialiser" }));

    await waitFor(() => {
      expect(reset).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(read.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    // Les positions retirées par la réinitialisation ne restent pas à l'écran
    await waitFor(() => {
      [readPositions, readAllocation, readRisk].forEach((spy, index) => {
        expect(spy.mock.calls.length).toBeGreaterThan(readsBefore[index] ?? 0);
      });
    });
    expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Portefeuille réinitialisé");
  });

  it("relit la répartition et le risque quand un ordre de ce portefeuille change, même en arrière-plan", async () => {
    const readAllocation = vi.fn<FakeHandler>(() => jsonResponse(200, fakeAllocation()));
    const readRisk = vi.fn<FakeHandler>(() => jsonResponse(200, fakeRisk()));
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
      [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
      [`GET ${ROUTE}/positions`]: () => jsonResponse(200, [fakePosition()]),
      [`GET ${ROUTE}/allocation`]: readAllocation,
      [`GET ${ROUTE}/risk`]: readRisk,
      "GET /api/v1/protections": () => jsonResponse(200, []),
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
    await screen.findByRole("table", { name: /Risque de chaque position/ });
    const readsBefore = [readAllocation, readRisk].map((spy) => spy.mock.calls.length);

    // Un ordre limité exécuté par le serveur pendant que l'écran est ouvert (TRD-03)
    emitRealtime("/user/queue/orders", {
      orderId: "cccccccc-0000-0000-0000-000000000001",
      portfolioId: PORTFOLIO.id,
      symbol: "KO",
      status: "FILLED",
    });

    await waitFor(() => {
      expect([readAllocation, readRisk].map((spy) => spy.mock.calls.length)).toEqual(
        readsBefore.map((count) => count + 1),
      );
    });
  });

  it("un portefeuille de concours montre sa fenêtre de trading et ne se réinitialise pas (FOR-06)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET /api/v1/portfolios/${FAKE_COMPETITION_PORTFOLIO.id}`]: () =>
        jsonResponse(200, FAKE_COMPETITION_PORTFOLIO),
    });
    await renderAppAt(`/portfolios/${FAKE_COMPETITION_PORTFOLIO.id}`);

    expect(
      await screen.findByRole("heading", { level: 1, name: FAKE_COMPETITION_PORTFOLIO.name }),
    ).toBeVisible();
    expect(screen.getByText(/^Portefeuille de concours : il se trade du /)).toBeVisible();
    expect(screen.getByRole("link", { name: "Voir l'Arène" })).toHaveAttribute("href", "/arena");
    expect(screen.queryByRole("button", { name: "Réinitialiser" })).toBeNull();
  });

  it("le portefeuille d'exemple de task seed est étiqueté « Exemple » et se réinitialise (EXT-28)", async () => {
    const example = fakePortfolio({
      id: "aaaaaaaa-0000-0000-0000-0000000000e1",
      name: "Portefeuille d'exemple",
      kind: "EXAMPLE",
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET /api/v1/portfolios/${example.id}`]: () => jsonResponse(200, example),
    });
    await renderAppAt(`/portfolios/${example.id}`);

    const heading = await screen.findByRole("heading", { level: 1, name: example.name });
    expect(heading.closest("header")).toHaveTextContent("Exemple");
    expect(screen.getByRole("button", { name: "Réinitialiser" })).toBeVisible();
  });

  it("dit qu'un portefeuille est introuvable sans révéler à qui il appartient", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET ${ROUTE}`]: () =>
        jsonResponse(404, {
          status: 404,
          code: "PORTFOLIO_NOT_FOUND",
          detail: "Portefeuille introuvable.",
        }),
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    expect(await screen.findByText("Portefeuille introuvable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir mes portefeuilles" })).toBeInTheDocument();
  });
});

describe("Positions et répartition (UI-03, UI-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubPortfolio(overrides: Record<string, FakeHandler> = {}) {
    return stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
      [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, [fakeJournalLine()]),
      [`GET ${ROUTE}/positions`]: (_init, url) =>
        jsonResponse(
          200,
          url.searchParams.get("status") === "CLOSED"
            ? [
                fakePosition({
                  status: "CLOSED",
                  quantity: "0",
                  closedQuantity: "10",
                  averageExitPrice: "105",
                  realizedPnl: "50.00",
                  lastPrice: null,
                  lastPriceAt: null,
                  lastPriceSource: null,
                  marketValue: null,
                  unrealizedPnl: null,
                  unrealizedPnlRatio: null,
                  closedAt: "2026-10-29T14:30:00Z",
                  closeReason: "TRADED",
                }),
              ]
            : [fakePosition()],
        ),
      [`GET ${ROUTE}/allocation`]: () => jsonResponse(200, fakeAllocation()),
      ...overrides,
    });
  }

  it("montre les positions ouvertes au dernier cours, avec leur P&L latent en montant et en pourcentage", async () => {
    stubPortfolio();
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    const table = await screen.findByRole("table", { name: "Positions ouvertes" });
    const row = normalizeSpaces(within(table).getAllByRole("row")[1]?.textContent ?? null);
    expect(row).toContain("KO");
    expect(row).toContain("112,00 USD");
    expect(row).toContain("+120,00 USD");
    expect(row).toContain("+12,00 %");
  });

  it("dit la valeur actuelle et le montant investi, et propose « Acheter » à qui peut passer un ordre (EXT-68)", async () => {
    stubPortfolio({
      "GET /api/v1/market/overview/series/KO": () =>
        jsonResponse(200, fakeOverviewItem({ symbol: "KO", changeRatio: 0.023 })),
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    const table = await screen.findByRole("table", { name: "Positions ouvertes" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual(expect.arrayContaining(["Valeur actuelle"]));
    const row = normalizeSpaces(within(table).getAllByRole("row")[1]?.textContent ?? null);
    expect(row).toContain("prix moyen à 100,00 USD");
    expect(row).toContain("1 120,00 USD");
    expect(row).toContain("investi 1 000,00 USD");
    // La mini-courbe de la semaine, dite aux lecteurs d'écran
    expect(await within(table).findByText("Sur 7 jours : +2,30 %")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: /Acheter/ })).toHaveAttribute(
      "href",
      `/trade?portfolioId=${PORTFOLIO.id}&symbol=KO`,
    );
  });

  it("ne propose pas « Acheter » à un compte qui ne peut pas passer d'ordre (EXT-68)", async () => {
    const analyst = fakeAccount({
      roles: ["ANALYST"],
      permissions: TRADER_PERMISSIONS.filter((permission) => permission !== "order:place"),
    });
    stubPortfolio(sessionHandlers(analyst));
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    const table = await screen.findByRole("table", { name: "Positions ouvertes" });
    expect(within(table).queryByRole("link", { name: /Acheter/ })).not.toBeInTheDocument();
  });

  it("montre les positions fermées : dates, prix d'entrée et de sortie, P&L réalisé, durée de détention", async () => {
    stubPortfolio();
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("tab", { name: "Fermées (1)" }));

    const table = await screen.findByRole("table", { name: "Positions fermées" });
    const row = normalizeSpaces(within(table).getAllByRole("row")[1]?.textContent ?? null);
    expect(row).toContain("100,00 → 105,00 USD");
    expect(row).toContain("+50,00 USD");
    expect(row).toContain("3 j 4 h");
    expect(row).toContain("Vente");
  });

  it("répartit la valeur par classe d'actifs et par devise, liquidités comprises", async () => {
    stubPortfolio();
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    const byClass = await screen.findByRole("list", { name: "Par classe d'actifs" });
    expect(normalizeSpaces(byClass.textContent)).toContain("Liquidités6 800,00 USD · 68,0 %");
    expect(normalizeSpaces(byClass.textContent)).toContain("Actions2 100,00 USD · 21,0 %");
    const byCurrency = screen.getByRole("list", { name: "Par devise" });
    expect(normalizeSpaces(byCurrency.textContent)).toContain("Euro (EUR)1 100,00 USD · 11,0 %");
    expect(screen.getByText(/68,0 % en liquidités\./)).toBeInTheDocument();
  });

  it("relit la valeur quand un nouveau cours arrive pour un instrument détenu", async () => {
    const readPositions = vi.fn<FakeHandler>(() => jsonResponse(200, [fakePosition()]));
    stubPortfolio({ [`GET ${ROUTE}/positions`]: readPositions });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
    await screen.findByRole("table", { name: "Positions ouvertes" });
    const readsBefore = readPositions.mock.calls.length;

    emitRealtime("/topic/quotes/KO", { symbol: "KO", price: "113" });

    await waitFor(
      () => {
        expect(readPositions.mock.calls.length).toBeGreaterThan(readsBefore);
      },
      { timeout: 4_000 },
    );
  });

  it("protège une position : stop suiveur saisi en pourcentage, envoyé en part", async () => {
    const protect = vi.fn<FakeHandler>((init) =>
      jsonResponse(200, {
        id: "dddddddd-0000-0000-0000-000000000001",
        portfolioId: PORTFOLIO.id,
        symbol: "KO",
        stopLossPrice: "95",
        takeProfitPrice: null,
        trailingPercent: (sentJson(init) as { trailingPercent: string }).trailingPercent,
        trailingPeak: "112",
        trailingStopPrice: "106.4",
        status: "ACTIVE",
        triggeredBy: null,
        closingOrderId: null,
        statusDetail: null,
        updatedAt: "2026-10-28T14:00:00Z",
        version: 0,
      }),
    );
    stubPortfolio({
      "GET /api/v1/protections": () => jsonResponse(200, []),
      "PUT /api/v1/protections": protect,
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Positions ouvertes" });
    expect(within(table).getByText("Aucune")).toBeInTheDocument();
    await user.click(within(table).getByRole("button", { name: "Protéger la position KO" }));
    const dialog = await screen.findByRole("dialog", { name: "Protéger la position KO" });
    await user.type(within(dialog).getByLabelText("Stop-loss (USD)", { exact: true }), "95");
    await user.type(within(dialog).getByLabelText("Stop suiveur (%)", { exact: true }), "5");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(protect).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(protect.mock.calls[0]?.[0])).toEqual({
      portfolioId: PORTFOLIO.id,
      symbol: "KO",
      stopLossPrice: "95",
      trailingPercent: "0.05",
    });
  });
});

describe("La diversification d'un portefeuille (EXT-143)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les lignes effectives, le ratio, les paires corrélées et la répartition par dimension", async () => {
    const user = userEvent.setup();
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
      [`GET ${ROUTE}/risk`]: () => jsonResponse(200, fakeRisk()),
    });
    await renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    const card = await screen.findByRole("region", { name: "Diversification" });
    expect(await within(card).findByText("1,21")).toBeVisible();
    expect(normalizeSpaces(card.textContent)).toContain("KO · UST-2031 : -0,12");
    const sectors = within(card).getByRole("list", { name: "Répartition par secteur" });
    expect(normalizeSpaces(sectors.textContent)).toContain("Consommation de base48,0 %");
    await user.click(within(card).getByRole("radio", { name: "Zone" }));
    expect(
      normalizeSpaces(within(card).getByRole("list", { name: "Répartition par zone" }).textContent),
    ).toContain("Amérique du Nord80,0 %");
  });
});
