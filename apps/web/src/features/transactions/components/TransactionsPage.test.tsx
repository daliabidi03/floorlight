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
import { simulatePhoneScreen, simulateWideScreen } from "@/test/screen-size";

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
    // Les chiffres de la page (EXT-229) demandent des pages d'une ligne : elles ont leur réponse,
    // les demandes du tableau gardent celles du test
    "GET /api/v1/executions": (init, url) =>
      url.searchParams.get("size") === "1" ? page([], 0) : executions(init, url),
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

async function showColumn(header: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /^Colonnes/ }));
  await user.click(screen.getByRole("checkbox", { name: header }));
  await user.keyboard("{Escape}");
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
    // Le portefeuille est dans « Colonnes » et dans le détail : il coupait le tableau (EXT-244)
    expect(within(table).queryByRole("columnheader", { name: /Portefeuille/ })).toBeNull();
    await showColumn("Portefeuille");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent("Croissance");
    expect(rows[1]).toHaveTextContent(/1\s823,50 USD/);
    expect(rows[2]).toHaveTextContent("Déclenché par le stop-loss");
    expect(screen.getByText("2 transactions")).toBeInTheDocument();
  });
  it("montre sur un téléphone l'instrument, le sens et le montant de chaque exécution", async () => {
    simulatePhoneScreen();
    try {
      await showHistory(() => page([fakeExecution(), SALE]));

      const list = await screen.findByRole("list", { name: "Historique des transactions" });
      const [first] = within(list).getAllByRole("listitem");
      expect(first).toHaveTextContent("AAPL");
      expect(first).toHaveTextContent("Achat");
      expect(first).toHaveTextContent(/1\s823,50 USD/);
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
    } finally {
      simulateWideScreen();
    }
  });

  it("donne ses quatre chiffres en une bande, chacun avec sa portée écrite (EXT-242)", async () => {
    await showHistory(() => page([fakeExecution(), SALE]));
    await screen.findByRole("table", { name: "Historique des transactions" });

    const figures = screen.getByRole("region", { name: "Chiffres de l'historique" });
    const terms = within(figures)
      .getAllByRole("term")
      .map((term) => term.textContent);
    expect(terms).toEqual(["Transactions", "Achats", "Ventes", "Dernière exécution"]);
    expect(within(figures).getAllByText("Toute la période")).toHaveLength(3);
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

    await user.type(screen.getByLabelText("Du"), "28102026");
    await user.type(screen.getByLabelText("Au"), "27102026");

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

  it("exporte le détail écrit par le serveur, avec les filtres et le fuseau, puis son dictionnaire", async () => {
    const exported = vi.fn<FakeHandler>(
      () =>
        new Response("\uFEFFDate et heure;Portefeuille\r\nTotal USD;2 exécutions", {
          status: 200,
          headers: {
            "Content-Type": "text/csv;charset=UTF-8",
            "X-Export-Lines": "2",
            "X-Export-Total": "2",
          },
        }),
    );
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/portfolios": () => jsonResponse(200, [PORTFOLIO]),
      "GET /api/v1/executions": () => page([fakeExecution(), SALE]),
      "GET /api/v1/executions/export": exported,
      "GET /api/v1/executions/export/dictionary": () =>
        new Response("Colonne;Définition", {
          status: 200,
          headers: { "Content-Type": "text/csv;charset=UTF-8" },
        }),
    });
    await renderAppAt("/transactions?symbol=KO");
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Historique des transactions" });

    await user.click(screen.getByRole("button", { name: "Exporter en CSV" }));

    await waitFor(() => {
      expect(blobs).toHaveLength(1);
    });
    const query = lastQuery(exported);
    expect(query.get("symbol")).toBe("KO");
    expect(query.get("timeZone")).not.toBeNull();
    expect(query.get("page")).toBeNull();
    // Les octets du fichier commencent par la marque BOM (EF BB BF) qu'Excel attend
    const bytes = new Uint8Array((await blobs[0]?.arrayBuffer()) ?? new ArrayBuffer(0));
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(await blobs[0]?.text()).toContain("Total USD;2 exécutions");

    // Le dictionnaire s'ouvre dans un panneau (EXT-229) ; son fichier reste téléchargeable
    await user.click(screen.getByRole("button", { name: "Dictionnaire des colonnes" }));
    const dictionary = await screen.findByRole("dialog", { name: "Dictionnaire des colonnes" });
    await user.click(
      await within(dictionary).findByRole("button", { name: "Télécharger le fichier" }),
    );
    await waitFor(() => {
      expect(blobs).toHaveLength(2);
    });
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

  it("écrit les frais aux décimales de leur devise ; le détail garde leur valeur exacte (AUD-33)", async () => {
    const odd = fakeExecution({ commission: "3.32235" });
    const yen = fakeExecution({
      executionId: "e0000000-0000-0000-0000-000000000005",
      symbol: "7203.T",
      currency: "JPY",
      commission: "152.5",
    });
    await showHistory(() => page([odd, yen]));
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Historique des transactions" });
    const rows = within(table).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("3,32 USD");
    expect(rows[1]).not.toHaveTextContent("3,32235");
    expect(rows[2]).toHaveTextContent("152 JPY");

    await user.click(
      within(table).getByRole("button", { name: /^Ouvrir le détail de l'exécution AAPL du / }),
    );
    const detail = await screen.findByRole("dialog", { name: "Détail de l'exécution" });
    expect(detail).toHaveTextContent("Frais3,32235 USD");
  });

  it("montre la source du prix de chaque exécution, sans deviner celles qui ne l'ont pas (ADR-107, AUD-04)", async () => {
    const replayed = fakeExecution({
      executionId: "e0000000-0000-0000-0000-000000000003",
      symbol: "JPM",
      priceSource: "HISTORICAL_REPLAY",
      priceMode: "HISTORICAL_REPLAY",
    });
    const unrecorded = fakeExecution({
      executionId: "e0000000-0000-0000-0000-000000000004",
      symbol: "XOM",
      priceSource: null,
      priceMode: null,
      priceQuotedAt: null,
    });
    await showHistory(() => page([fakeExecution(), replayed, unrecorded]));
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Historique des transactions" });
    await showColumn("Source du prix");
    expect(within(table).getByRole("columnheader", { name: "Source du prix" })).toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Réel différé");
    expect(rows[2]).toHaveTextContent("Rejeu");
    expect(rows[3]).toHaveTextContent("Non enregistrée");

    await user.click(
      within(table).getByRole("button", { name: /^Ouvrir le détail de l'exécution JPM du / }),
    );
    const detail = await screen.findByRole("dialog", { name: "Détail de l'exécution" });
    expect(detail).toHaveTextContent("Mode du prixRejeu historique");
    expect(detail).toHaveTextContent("Cours de référence182,20 USD");
    expect(detail).toHaveTextContent("Coût de la fourchette0,90 USD");
  });

  it("ouvre le détail d'une exécution et masque une colonne au choix (EXT-231)", async () => {
    await showHistory(vi.fn<FakeHandler>(() => page([fakeExecution()])));
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Historique des transactions" });

    // Chaque ligne s'ouvre sur tous les champs du serveur, identifiants compris
    await user.click(
      within(table).getByRole("button", { name: /^Ouvrir le détail de l'exécution AAPL du / }),
    );
    const detail = await screen.findByRole("dialog", { name: "Détail de l'exécution" });
    expect(detail).toHaveTextContent("e0000000-0000-0000-0000-000000000001");
    expect(detail).toHaveTextContent("o0000000-0000-0000-0000-000000000001");
    expect(detail).toHaveTextContent("1,82 USD");
    await user.keyboard("{Escape}");

    // Une colonne masquée disparaît ; la date et l'instrument restent toujours
    await user.click(screen.getByRole("button", { name: /^Colonnes/ }));
    await user.click(screen.getByRole("checkbox", { name: "Frais" }));
    await user.keyboard("{Escape}");
    expect(within(table).queryByRole("columnheader", { name: /Frais/ })).not.toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: /Exécutée le/ })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: /Instrument/ })).toBeInTheDocument();
  });
});
