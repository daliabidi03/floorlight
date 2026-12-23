import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  ClientPerformanceDetailResponse,
  ClientPerformancePageResponse,
  ClientPerformanceResponse,
  DayActivityResponse,
  StatisticsResponse,
} from "@/shared/lib/api/generated/core-api";
import { type FakeHandler, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

function client(overrides: Partial<ClientPerformanceResponse>): ClientPerformanceResponse {
  return {
    clientId: "c1",
    displayName: "Amira",
    isDemo: false,
    status: "ACTIVE",
    portfolioCount: 1,
    totalValueUsd: "10500.00",
    capitalUsd: "10000.00",
    profitUsd: "500.00",
    returnRatio: "0.0500",
    isValuationComplete: true,
    recentOrders: 3,
    lastActivityAt: "2026-10-30T09:00:00Z",
    openRiskAlerts: 0,
    ...overrides,
  };
}

const AMIRA = client({});
const DEMO = client({
  clientId: "c2",
  displayName: "Démo Actif 002",
  isDemo: true,
  totalValueUsd: "90000.00",
  capitalUsd: "100000.00",
  profitUsd: "-10000.00",
  returnRatio: "-0.1000",
  openRiskAlerts: 2,
});
const NEWCOMER = client({
  clientId: "c3",
  displayName: "Bilel",
  portfolioCount: 0,
  totalValueUsd: "0.00",
  capitalUsd: "0.00",
  profitUsd: "0.00",
  returnRatio: null,
  recentOrders: 0,
  lastActivityAt: null,
});

function page(items: ClientPerformanceResponse[]): ClientPerformancePageResponse {
  return {
    items,
    page: 0,
    size: 20,
    totalCount: items.length,
    overview: {
      clients: items.length,
      withPortfolio: items.filter((item) => item.returnRatio !== null).length,
      inProfit: items.filter((item) => Number(item.returnRatio) > 0).length,
      inLoss: items.filter((item) => Number(item.returnRatio) < 0).length,
      medianReturn: items.some((item) => item.returnRatio !== null) ? "-0.0250" : null,
    },
    computedAt: "2026-10-30T21:05:12Z",
  };
}

const DETAIL: ClientPerformanceDetailResponse = {
  client: DEMO,
  portfolios: [
    {
      portfolioId: "p1",
      name: "Dinars",
      currency: "TND",
      initialCapital: "100000.000",
      totalValue: "95000.000",
      profitSinceStart: "-5000.000",
      returnRatio: "-0.0500",
      isValuationComplete: true,
      openPositionCount: 4,
    },
  ],
  computedAt: "2026-10-30T21:05:12Z",
};

function activity(
  day: string,
  placed: number,
  filled: number,
  active: number,
): DayActivityResponse {
  return {
    day,
    activeClients: active,
    ordersPlaced: placed,
    ordersFilled: filled,
    ordersPartiallyFilled: 0,
    ordersPending: 0,
    ordersCancelled: 0,
    ordersRejected: 0,
    ordersExpired: placed - filled,
  };
}

const STATISTICS: StatisticsResponse = {
  firstDay: "2026-10-28",
  lastDay: "2026-10-30",
  population: "ALL",
  activeClients: { today: 12, last7Days: 140, last30Days: 205 },
  days: [
    activity("2026-10-28", 40, 30, 20),
    activity("2026-10-29", 60, 48, 30),
    activity("2026-10-30", 5, 5, 12),
  ],
  volumes: [{ day: "2026-10-29", currency: "USD", executions: 48, notional: "125000.50" }],
  tradedByCurrency: [{ currency: "USD", executions: 83, notional: "210000.75" }],
  topInstruments: [{ symbol: "KO", currency: "USD", executions: 30, notional: "2700.00" }],
  riskAlerts: [{ kind: "MAX_POSITION_WEIGHT", opened: 7 }],
  moduleUsage: [
    { module: "TRADING", actions: 120 },
    { module: "ACCOUNTS", actions: 45 },
  ],
  performance: [
    { from: null, to: "-0.20", clients: 1 },
    { from: "-0.20", to: "0", clients: 4 },
    { from: "0", to: null, clients: 5 },
  ],
  closedUntil: "2026-10-30T00:00:00Z",
  computedAt: "2026-10-30T21:05:12Z",
};

async function openClientsTab() {
  await userEvent.click(await screen.findByRole("tab", { name: "Clients et performances" }));
}

function platform(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/statistics": () => jsonResponse(200, STATISTICS),
    "GET /api/v1/admin/client-performances": (_init, url) =>
      jsonResponse(
        200,
        page(url.searchParams.get("population") === "DEMO" ? [DEMO] : [AMIRA, DEMO, NEWCOMER]),
      ),
    "GET /api/v1/admin/client-performances/c2": () => jsonResponse(200, DETAIL),
    "GET /api/v1/admin/statistics/dali": () =>
      jsonResponse(200, { conversationCount: 1234, exchangeCount: 5678, userCount: 42 }),
    ...handlers,
  });
}

describe("Statistiques : les clients et leurs performances (ADM-09)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre chaque client, sa valeur et son rendement signés, la démonstration étiquetée", async () => {
    platform();
    await renderAppAt("/admin/statistics");
    await openClientsTab();

    const table = await screen.findByRole("table", { name: "Clients et leurs performances" });
    const demoRow = within(table).getByText("Démo Actif 002").closest("tr");
    expect(demoRow).toHaveTextContent("Démonstration");
    expect(demoRow).toHaveTextContent("-10,00 %");
    expect(demoRow).toHaveTextContent("-10 000,00 USD");
    const amiraRow = within(table).getByText("Amira").closest("tr");
    expect(amiraRow).toHaveTextContent("+5,00 %");
    expect(amiraRow).not.toHaveTextContent("Démonstration");
    // Sans portefeuille : pas de rendement, et rien à ouvrir
    const newcomerRow = within(table).getByText("Bilel").closest("tr");
    expect(newcomerRow).toHaveTextContent("aucun portefeuille");
    expect(newcomerRow).toHaveTextContent("Aucune");
    expect(
      within(newcomerRow as HTMLElement).getByRole("button", { name: /Voir les portefeuilles/ }),
    ).toBeDisabled();
    expect(screen.getByText(/1 est\s+en gain et 1 en perte/)).toBeInTheDocument();
  });

  it("compte à part les clients de démonstration, choisis côté serveur", async () => {
    const fetchSpy = platform();
    await renderAppAt("/admin/statistics");
    await openClientsTab();
    await screen.findByRole("table", { name: "Clients et leurs performances" });

    await userEvent.selectOptions(screen.getByLabelText("Clients"), "DEMO");
    await userEvent.click(screen.getByRole("button", { name: "Filtrer" }));

    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([input]) => input.includes("population=DEMO"))).toBe(true);
    });
    const table = await screen.findByRole("table", { name: "Clients et leurs performances" });
    await waitFor(() => {
      expect(within(table).queryByText("Amira")).not.toBeInTheDocument();
    });
    expect(within(table).getByText("Démo Actif 002")).toBeInTheDocument();
  });

  it("ouvre les portefeuilles d'un client, chacun dans sa devise", async () => {
    platform();
    await renderAppAt("/admin/statistics");
    await openClientsTab();
    const table = await screen.findByRole("table", { name: "Clients et leurs performances" });

    await userEvent.click(
      within(table).getByRole("button", { name: "Voir les portefeuilles de Démo Actif 002" }),
    );

    const dialog = await screen.findByRole("dialog", { name: "Portefeuilles de Démo Actif 002" });
    const portfolios = await within(dialog).findByRole("table", {
      name: "Portefeuilles de Démo Actif 002",
    });
    expect(portfolios).toHaveTextContent("Dinars");
    expect(portfolios).toHaveTextContent("95 000,000 TND");
    expect(portfolios).toHaveTextContent("-5,00 %");
  });

  it("dit quand aucun client ne correspond", async () => {
    platform({
      "GET /api/v1/admin/client-performances": () => jsonResponse(200, page([])),
    });
    await renderAppAt("/admin/statistics");
    await openClientsTab();

    expect(await screen.findByText("Aucun client ne correspond")).toBeInTheDocument();
  });

  it("dit l'erreur avec sa référence et propose de réessayer", async () => {
    platform({
      "GET /api/v1/admin/client-performances": () =>
        jsonResponse(503, {
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Le calcul des performances est indisponible.",
          correlationId: "c0ffee00-0000-0000-0000-000000000001",
        }),
    });
    await renderAppAt("/admin/statistics");
    await openClientsTab();

    expect(
      await screen.findByText("Le calcul des performances est indisponible."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});

describe("Statistiques : la vue d'ensemble de la plateforme (ADM-11)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("commence par quatre nombres, puis les ordres par jour avec ce qu'il faut retenir", async () => {
    platform();
    await renderAppAt("/admin/statistics");

    expect(await screen.findByText("Clients actifs sur 30 jours")).toBeInTheDocument();
    expect(screen.getByText("205")).toBeInTheDocument();
    expect(screen.getByText("Ordres passés sur 3 jours")).toBeInTheDocument();
    expect(screen.getByText("105")).toBeInTheDocument();
    const orders = screen.getByRole("region", { name: "Ordres passés par jour" });
    expect(orders).toHaveTextContent(/105 ordres passés sur la période, dont 79\s%\sexécutés/);
    expect(screen.getByRole("list", { name: "Instruments les plus traités" })).toHaveTextContent(
      "30 exécutions",
    );
    expect(screen.getByRole("list", { name: "Répartition des rendements" })).toHaveTextContent(
      /moins de -20\s%/,
    );
    await userEvent.click(screen.getByText("Volumes, activité des modules et alertes de risque"));
    expect(screen.getByRole("list", { name: "Usage des modules" })).toHaveTextContent("Trading");
    expect(screen.getByRole("region", { name: "Montants échangés" })).toHaveTextContent(
      /210\s000,75\sUSD/,
    );
  });

  it("ne saute aucun niveau de titre : un h2 avant les graphiques (AUD-36)", async () => {
    platform();
    await renderAppAt("/admin/statistics");
    await screen.findByRole("region", { name: "Ordres passés par jour" });

    const levels = within(screen.getByRole("main"))
      .getAllByRole("heading")
      .map((heading) => Number(heading.tagName.slice(1)))
      .filter((level) => !Number.isNaN(level));
    levels.forEach((level, index) => {
      expect(level - (levels[index - 1] ?? 0)).toBeLessThanOrEqual(1);
    });
  });

  it("donne les mêmes chiffres en tableau, sans survol", async () => {
    platform();
    await renderAppAt("/admin/statistics");
    const orders = await screen.findByRole("region", { name: "Ordres passés par jour" });

    await userEvent.click(within(orders).getByText("Voir les données"));

    const table = within(orders).getByRole("table", { name: "Ordres passés par jour" });
    expect(within(table).getByText("jeudi 29/10/2026").closest("tr")).toHaveTextContent("48");
  });

  it("une période vide : une ligne remplace chaque graphique plat ou liste de barres vide (EXT-242)", async () => {
    platform({
      "GET /api/v1/admin/statistics": () =>
        jsonResponse(200, {
          ...STATISTICS,
          activeClients: { today: 0, last7Days: 0, last30Days: 0 },
          days: [activity("2026-10-28", 0, 0, 0), activity("2026-10-29", 0, 0, 0)],
          topInstruments: [],
          riskAlerts: [],
          moduleUsage: [],
        }),
    });
    await renderAppAt("/admin/statistics");

    const orders = await screen.findByRole("region", { name: "Ordres passés par jour" });
    expect(within(orders).getByText("Aucun ordre sur la période")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Graphique : ordres passés par jour" })).toBeNull();
    await userEvent.click(screen.getByText("Volumes, activité des modules et alertes de risque"));
    // Les listes de barres vides aussi (série du 27/11 : « Usage des modules » restait vide)
    const emptyCards: [string, string][] = [
      ["Ordres passés par jour", "Aucun ordre sur la période"],
      ["Clients actifs par jour", "Aucun client actif sur la période"],
      ["Usage des modules", "Aucune action sur la période"],
      ["Instruments les plus traités", "Aucune exécution sur la période"],
      ["Alertes de risque", "Aucune alerte sur la période"],
    ];
    for (const [card, line] of emptyCards) {
      const region = screen.getByRole("region", { name: card });
      expect(within(region).getByText(line)).toBeInTheDocument();
      // Dit une seule fois : pas de « À retenir » qui répète la ligne vide (preuve du 28/11)
      expect(within(region).queryByText("À retenir")).toBeNull();
      expect(within(region).getAllByText(new RegExp(line))).toHaveLength(1);
    }
  });

  it("se lit au clavier : chaque jour du graphique est annoncé", async () => {
    platform();
    await renderAppAt("/admin/statistics");
    const chart = await screen.findByRole("group", { name: "Graphique : ordres passés par jour" });

    chart.focus();
    await userEvent.keyboard("{ArrowLeft}");

    // Annoncé par la région vivante : le jour, sa valeur, puis le détail
    expect(await screen.findByText(/jeudi 29\/10\/2026, 60, dont 48 exécutés/)).toBeInTheDocument();
  });

  it("s'ouvre sur les clients réels : les comptes des parcours automatiques n'y gonflent rien (EXT-241)", async () => {
    const fetchSpy = platform();
    await renderAppAt("/admin/statistics");
    await screen.findByText("Clients actifs sur 30 jours");

    const statisticsCalls = fetchSpy.mock.calls
      .map(([input]) => input)
      .filter((input) => input.includes("/api/v1/admin/statistics?"));
    expect(statisticsCalls.length).toBeGreaterThan(0);
    expect(statisticsCalls.filter((input) => !input.includes("population=REAL"))).toEqual([]);
    expect(screen.getByLabelText("Clients comptés")).toHaveValue("REAL");
    // Aucune référence interne à l'écran (« F-ADM-01 », EXT-241 V-35)
    expect(document.body).not.toHaveTextContent(/\bF-[A-Z]+-\d+/);
  });

  it("demande au serveur la période choisie", async () => {
    const fetchSpy = platform();
    await renderAppAt("/admin/statistics");
    await screen.findByText("Clients actifs sur 30 jours");

    await userEvent.click(screen.getByRole("radio", { name: "7 derniers jours" }));

    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([input]) => input.includes("days=7"))).toBe(true);
    });
  });

  it("dit l'erreur et propose de réessayer", async () => {
    platform({
      "GET /api/v1/admin/statistics": () =>
        jsonResponse(503, {
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Les statistiques sont indisponibles.",
          correlationId: "c0ffee00-0000-0000-0000-000000000002",
        }),
    });
    await renderAppAt("/admin/statistics");

    expect(await screen.findByText("Les statistiques sont indisponibles.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});

describe("Statistiques : l'usage de Dali (EXT-116)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre des compteurs seulement : conversations, échanges et comptes", async () => {
    platform();
    await renderAppAt("/admin/statistics");

    await userEvent.click(
      await screen.findByText("Volumes, activité des modules et alertes de risque"),
    );
    const usage = await screen.findByRole("region", { name: "Usage de Dali" });
    expect(usage).toHaveTextContent("Conversations1 234");
    expect(usage).toHaveTextContent("Échanges5 678");
    expect(usage).toHaveTextContent("Comptes42");
  });
});
