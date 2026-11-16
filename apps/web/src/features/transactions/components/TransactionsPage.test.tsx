import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio } from "@/test/fake-portfolios";
import { emitRealtime } from "@/test/fake-realtime";
import { fakeExecution } from "@/test/fake-transactions";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio({ id: "p-1", name: "Croissance" });
const SALE = fakeExecution({
  executionId: "e0000000-0000-0000-0000-000000000002",
  symbol: "KO",
  side: "SELL",
  orderType: "MARKET",
  source: "STOP_LOSS",
  quantity: "5",
  price: "61.2",
  notional: "306",
  commission: "0.31",
});

function page(items: unknown[], totalCount = items.length, pageNumber = 0) {
  return jsonResponse(200, { items, page: pageNumber, size: 25, totalCount });
}

async function showHistory(executions: FakeHandler) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    "GET /api/v1/portfolios": () => jsonResponse(200, [PORTFOLIO]),
    "GET /api/v1/executions": executions,
  });
  await renderAppAt("/transactions");
}

/** Paramètres de la dernière demande d'historique. */
function lastQuery(handler: ReturnType<typeof vi.fn<FakeHandler>>): URLSearchParams {
  const call = handler.mock.calls.at(-1);
  if (call === undefined) {
    throw new Error("aucune demande d'historique");
  }
  return call[1].searchParams;
}

describe("Historique des transactions (TRD-05)", () => {
  const blobs: Blob[] = [];

  beforeEach(() => {
    blobs.length = 0;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (blob: Blob) => {
        blobs.push(blob);
        return "blob:historique";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("montre chaque exécution, son portefeuille, son origine et ses montants", async () => {
    await showHistory(() => page([fakeExecution(), SALE]));

    const table = await screen.findByRole("table", { name: "Historique des transactions" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent("Croissance");
    expect(rows[1]).toHaveTextContent(/1\s823,50 USD/);
    expect(rows[2]).toHaveTextContent("Déclenché par le stop-loss");
    expect(screen.getByText("2 transactions")).toBeInTheDocument();
  });

  it("envoie les filtres au serveur et revient à la première page", async () => {
    const executions = vi.fn<FakeHandler>(() => page([fakeExecution()]));
    await showHistory(executions);
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Historique des transactions" });

    await user.type(screen.getByLabelText("Instrument"), "ko");
    await user.selectOptions(screen.getByLabelText("Sens"), "SELL");
    await user.click(screen.getByRole("button", { name: "Filtrer" }));

    await waitFor(() => {
      expect(lastQuery(executions).get("symbol")).toBe("KO");
    });
    expect(lastQuery(executions).get("side")).toBe("SELL");
    expect(lastQuery(executions).get("page")).toBe("0");
  });

  it("refuse une période à l'envers avant de demander quoi que ce soit", async () => {
    const executions = vi.fn<FakeHandler>(() => page([fakeExecution()]));
    await showHistory(executions);
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Historique des transactions" });

    await user.type(screen.getByLabelText("Du"), "2026-10-28");
    await user.type(screen.getByLabelText("Au"), "2026-10-27");

    expect(screen.getByText("La date de début doit précéder la date de fin.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filtrer" })).toBeDisabled();
  });

  it("trie par montant côté serveur, d'abord du plus grand au plus petit", async () => {
    const executions = vi.fn<FakeHandler>(() => page([fakeExecution()]));
    await showHistory(executions);
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Historique des transactions" });

    await user.click(screen.getByRole("button", { name: "Montant" }));
    await waitFor(() => {
      expect(lastQuery(executions).get("sort")).toBe("NOTIONAL");
    });
    expect(lastQuery(executions).get("isAscending")).toBe("false");
    await user.click(screen.getByRole("button", { name: "Montant" }));

    await waitFor(() => {
      expect(lastQuery(executions).get("isAscending")).toBe("true");
    });
    expect(screen.getByRole("columnheader", { name: /Montant/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  });

  it("passe à la page suivante", async () => {
    const executions = vi.fn<FakeHandler>((_, url) =>
      page([fakeExecution()], 60, Number(url.searchParams.get("page"))),
    );
    await showHistory(executions);
    const user = userEvent.setup();

    expect(await screen.findByText(/Page 1 sur 3/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Suivante" }));

    expect(await screen.findByText(/Page 2 sur 3/)).toBeInTheDocument();
    expect(lastQuery(executions).get("page")).toBe("1");
  });

  it("exporte en CSV tous les résultats des filtres", async () => {
    const executions = vi.fn<FakeHandler>(() => page([fakeExecution(), SALE]));
    await showHistory(executions);
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Historique des transactions" });

    await user.click(screen.getByRole("button", { name: "Exporter en CSV" }));

    await waitFor(() => {
      expect(blobs).toHaveLength(1);
    });
    expect(lastQuery(executions).get("size")).toBe("5000");
    const csv = await blobs[0]?.text();
    expect(csv).toContain("KO;Vente;Au marché;Déclenché par le stop-loss;5;61,2;USD;306;0,31");
  });

  it("explique la page vide, sans ou avec filtres", async () => {
    const executions = vi.fn<FakeHandler>(() => page([]));
    await showHistory(executions);
    const user = userEvent.setup();

    expect(await screen.findByText("Aucune transaction pour l'instant")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Passer un premier ordre" })).toHaveAttribute(
      "href",
      "/trade",
    );
    await user.type(screen.getByLabelText("Instrument"), "TSLA");
    await user.click(screen.getByRole("button", { name: "Filtrer" }));

    expect(await screen.findByText("Aucune transaction pour ces filtres")).toBeInTheDocument();
  });

  it("se relit dès qu'une exécution est annoncée, même en arrière-plan", async () => {
    const executions = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(page([]))
      .mockReturnValue(page([fakeExecution()]));
    await showHistory(executions);
    expect(await screen.findByText("Aucune transaction pour l'instant")).toBeInTheDocument();

    act(() => {
      emitRealtime("/user/queue/orders", {
        orderId: "o-1",
        portfolioId: "p-1",
        symbol: "AAPL",
        status: "FILLED",
      });
    });

    expect(
      await screen.findByRole("table", { name: "Historique des transactions" }),
    ).toBeInTheDocument();
  });

  it("propose de réessayer si l'historique ne se charge pas", async () => {
    const executions = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
      )
      .mockReturnValue(page([fakeExecution()]));
    await showHistory(executions);
    const user = userEvent.setup();

    await screen.findByText("Le service est momentanément indisponible.", undefined, {
      timeout: 5000,
    });
    await user.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(
      await screen.findByRole("table", { name: "Historique des transactions" }),
    ).toBeInTheDocument();
  });
});
