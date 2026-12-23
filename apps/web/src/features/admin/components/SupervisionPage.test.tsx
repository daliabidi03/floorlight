import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SupervisionResponse } from "@/shared/lib/api/generated/core-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { SupervisionPage } from "./SupervisionPage";

/** EXT-56 : un fil interrompu garde le dernier vrai cours, jamais un prix simulé. */
const INTERRUPTED =
  "Fil interrompu (quota atteint) : ses instruments gardent leur dernier vrai cours, jamais un prix simulé.";

const UP = (service: string) => ({
  status: "UP",
  service,
  version: "0.1.0",
  checks: { database: "UP" },
});

const SUPERVISION: SupervisionResponse = {
  metrics: {
    isAvailable: true,
    services: [
      {
        job: "core-api",
        isUp: true,
        availability24h: 0.9993,
        requestsPerSecond: 12.5,
        errorRatio: null,
        p95LatencyMilliseconds: 42,
      },
      {
        job: "risk-lab",
        isUp: false,
        availability24h: 0.5,
        requestsPerSecond: null,
        errorRatio: null,
        p95LatencyMilliseconds: null,
      },
    ],
    apiP95LatencyMilliseconds: 85,
    apiLatencyTargetMilliseconds: 300,
  },
  sources: [
    {
      code: "PRICE_FEED",
      name: "Fil des prix",
      state: "OK",
      lastSuccessAt: "2026-10-30T21:00:00Z",
      detail: null,
      instruments: null,
      realPrices: null,
    },
    {
      code: "YAHOO_FINANCE",
      name: "Yahoo Finance",
      state: "DEGRADED",
      lastSuccessAt: null,
      detail: INTERRUPTED,
      instruments: 990,
      realPrices: 985,
    },
    {
      code: "BCT",
      name: "Banque centrale de Tunisie",
      state: "OK",
      lastSuccessAt: "2026-10-30T20:59:00Z",
      detail: null,
      instruments: 1,
      realPrices: 1,
    },
    {
      code: "NEWS_FEED",
      name: "Actualités",
      state: "SILENT",
      lastSuccessAt: null,
      detail: "La collecte des actualités ne donne plus signe de vie.",
      instruments: null,
      realPrices: null,
    },
  ],
  database: {
    sizeBytes: 524288000,
    isQueryTrackingAvailable: true,
    slowQueries: [
      {
        role: "market_app",
        calls: 1868,
        meanMilliseconds: 1.13,
        maxMilliseconds: 12.6,
        totalMilliseconds: 2119,
        query: "SELECT wanted.symbol, latest.open_time FROM unnest($1)",
      },
    ],
    defaultPartitionRows: [
      { partition: "core.executions_default", rows: 0 },
      { partition: "core.audit_logs_default", rows: 0 },
    ],
  },
  checkedAt: "2026-10-30T21:05:12Z",
};

let supervision: SupervisionResponse = SUPERVISION;

function cardOf(service: string): HTMLElement {
  return screen.getByRole("article", { name: service });
}

describe("Supervision (ADM-12)", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        switch (url) {
          case "/api/v1/health":
            return Promise.resolve(jsonResponse(200, UP("core-api")));
          case "/api/v1/market/health":
            return Promise.resolve(
              jsonResponse(503, {
                ...UP("market-engine"),
                status: "DOWN",
                checks: { database: "DOWN" },
              }),
            );
          case "/api/v1/admin/supervision":
            return Promise.resolve(jsonResponse(200, supervision));
          case "/api/v1/ai/health":
            return Promise.reject(new TypeError("Failed to fetch"));
          default:
            return Promise.resolve(new Response("<html>Bad Gateway</html>", { status: 502 }));
        }
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    supervision = SUPERVISION;
  });

  it("montre un service en ligne, avec sa base et sa version", async () => {
    renderWithQueryClient(<SupervisionPage />);

    const card = cardOf("core-api");
    expect(await within(card).findByText("En ligne")).toBeInTheDocument();
    expect(within(card).getByText("Base de données")).toBeInTheDocument();
    expect(within(card).getByText("0.1.0")).toBeInTheDocument();
  });

  it("distingue un service qui répond mais dont la base est en panne (503)", async () => {
    renderWithQueryClient(<SupervisionPage />);

    const card = cardOf("market-engine");
    expect(await within(card).findByText("Dépendance en panne")).toBeInTheDocument();
    expect(within(card).getByText("ne répond pas")).toBeInTheDocument();
    expect(within(card).getByText("test-503")).toBeInTheDocument();
  });

  it("montre comme injoignable un service sans réponse ou avec une réponse inattendue", async () => {
    renderWithQueryClient(<SupervisionPage />);

    expect(await within(cardOf("ai-service")).findByText("Injoignable")).toBeInTheDocument();
    expect(await within(cardOf("risk-lab")).findByText("Injoignable")).toBeInTheDocument();
  });

  it("résume en une phrase quels services sont à vérifier", async () => {
    renderWithQueryClient(<SupervisionPage />);

    expect(
      await screen.findByText(
        /1 service\(s\) sur 4 répondent ; à vérifier : market-engine, ai-service, risk-lab/,
      ),
    ).toBeInTheDocument();
  });

  it("donne la disponibilité, les erreurs et la latence de chaque service, face à l'objectif", async () => {
    renderWithQueryClient(<SupervisionPage />);

    expect(
      await screen.findByText(/API au gateway : 95e centile à 85 ms, objectif sous 300 ms/),
    ).toHaveTextContent("tenu");
    const table = screen.getByRole("table", { name: "Mesures de chaque service" });
    const coreApi = within(table).getByText("core-api").closest("tr");
    expect(coreApi).toHaveTextContent(/99,93\s%/);
    expect(coreApi).toHaveTextContent("42 ms");
    expect(within(table).getByText("risk-lab").closest("tr")).toHaveTextContent("hors ligne");
  });

  it("dit l'état de chaque source par un mot, pas seulement par une couleur", async () => {
    renderWithQueryClient(<SupervisionPage />);

    await userEvent.click(await screen.findByText(/^Sources de données ·/));
    const sources = await screen.findByRole("region", {
      name: "Les sources de données répondent-elles ?",
    });
    expect(within(sources).getByText("Yahoo Finance").closest("li")).toHaveTextContent("Dégradée");
    expect(within(sources).getByText(INTERRUPTED)).toBeInTheDocument();
    expect(within(sources).getByText("Actualités").closest("li")).toHaveTextContent("Muette");
    expect(within(sources).getByText("Fil des prix").closest("li")).toHaveTextContent("Répond");
  });

  it("dit combien d'instruments chaque fournisseur couvre et combien ont un vrai cours", async () => {
    renderWithQueryClient(<SupervisionPage />);

    await userEvent.click(await screen.findByText(/^Sources de données ·/));
    const sources = await screen.findByRole("region", {
      name: "Les sources de données répondent-elles ?",
    });
    expect(within(sources).getByText("Yahoo Finance").closest("li")).toHaveTextContent(
      /985 vrais cours sur 990 instruments couverts/,
    );
    expect(within(sources).getByText("Banque centrale de Tunisie").closest("li")).toHaveTextContent(
      "1 vrai cours sur 1 instrument couvert",
    );
    expect(within(sources).getByText("Actualités").closest("li")).not.toHaveTextContent(
      "instrument",
    );
  });

  it("montre les requêtes les plus coûteuses et signale une ligne hors de sa partition", async () => {
    supervision = {
      ...SUPERVISION,
      database: {
        ...SUPERVISION.database,
        defaultPartitionRows: [{ partition: "core.audit_logs_default", rows: 3 }],
      },
    };
    renderWithQueryClient(<SupervisionPage />);

    const database = await screen.findByRole("region", { name: "La base de données tient-elle ?" });
    expect(database).toHaveTextContent(/500,0\sMo/);
    await userEvent.click(screen.getByText("Examiner les requêtes SQL lentes"));
    const slowQueries = await screen.findByRole("table", {
      name: "Requêtes qui ont pris le plus de temps",
    });
    expect(slowQueries).toHaveTextContent("market_app");
    // Le SQL est replié derrière « Voir la requête » (EXT-242)
    const folded = within(slowQueries).getAllByText("Voir la requête")[0]?.closest("details");
    expect(folded).not.toBeNull();
    expect(folded).not.toHaveAttribute("open");
    expect(
      within(database).getByText("Des lignes attendent leur partition mensuelle"),
    ).toBeInTheDocument();
  });

  it("dit quand Prometheus ne répond pas, sans cacher le reste", async () => {
    supervision = {
      ...SUPERVISION,
      metrics: {
        isAvailable: false,
        services: [],
        apiP95LatencyMilliseconds: null,
        apiLatencyTargetMilliseconds: 300,
      },
    };
    renderWithQueryClient(<SupervisionPage />);

    expect(await screen.findByText("Prometheus ne répond pas")).toBeInTheDocument();
    await userEvent.click(await screen.findByText(/^Sources de données ·/));
    expect(
      screen.getByRole("region", { name: "Les sources de données répondent-elles ?" }),
    ).toBeInTheDocument();
  });
});
