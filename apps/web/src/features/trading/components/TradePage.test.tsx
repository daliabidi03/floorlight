import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useToastStore } from "@/shared/ui/toast-store";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import {
  AIRBUS_DAILY_CANDLES,
  candleHandlers,
  fakeInstrumentDetail,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { currentChart } from "@/test/fake-chart";
import { fakePortfolio } from "@/test/fake-portfolios";
import { emitRealtime } from "@/test/fake-realtime";
import { fakeOrder, fakePreTradeCheck, fakePreview } from "@/test/fake-trading";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const CHARTED_INSTRUMENTS = [
  fakeInstrumentDetail({ symbol: "KO", name: "Coca-Cola", tickSize: "0.01" }),
  fakeInstrumentDetail({ symbol: "AIR", name: "Airbus" }),
];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function tradingHandlers(overrides: Record<string, FakeHandler> = {}): Record<string, FakeHandler> {
  return {
    ...sessionHandlers(TRADER),
    ...marketHandlers(CHARTED_INSTRUMENTS),
    ...quoteHandlers(),
    ...candleHandlers("KO", {}),
    ...candleHandlers("AIR", {}),
    "GET /api/v1/portfolios": () => jsonResponse(200, [PORTFOLIO]),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/orders": () => jsonResponse(200, []),
    "POST /api/v1/orders/preview": () => jsonResponse(200, fakePreview()),
    "POST /api/v1/pre-trade-checks": () => jsonResponse(200, fakePreTradeCheck()),
    ...overrides,
  };
}

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

function headerOf(init: RequestInit | undefined, name: string): string | undefined {
  return new Headers(init?.headers).get(name) ?? undefined;
}

describe("Passer un ordre (TRD-01, TRD-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("demande d'abord un portefeuille", async () => {
    stubPlatform(tradingHandlers({ "GET /api/v1/portfolios": () => jsonResponse(200, []) }));
    await renderAppAt("/trade");

    expect(await screen.findByText("Ouvrez d'abord un portefeuille")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ouvrir un portefeuille" })).toHaveAttribute(
      "href",
      "/portfolios",
    );
  });

  it("sans portefeuille, le message n'attend pas le catalogue et aucun squelette ne le repousse", async () => {
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/portfolios": () => jsonResponse(200, []),
        "GET /api/v1/market/instruments": () => new Promise<Response>(() => undefined),
      }),
    );
    await renderAppAt("/trade");

    expect(await screen.findByText("Ouvrez d'abord un portefeuille")).toBeInTheDocument();
    expect(document.querySelector(".animate-shimmer")).toBeNull();
  });

  it("cherche l'instrument dans une liste à saisie et montre son graphique à côté du ticket", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade");
    const user = userEvent.setup();

    // Sans instrument choisi : le portefeuille actif, pas un graphique vide (EXT-243, A.2 n° 5)
    expect(
      await screen.findByRole("region", { name: /^Portefeuille actif :/ }),
    ).toBeInTheDocument();
    await user.type(screen.getByRole("combobox", { name: "Instrument" }), "coca");
    await user.click(await screen.findByRole("option", { name: /^KO · / }));

    expect(screen.getByRole("combobox", { name: "Instrument" })).toHaveValue("KO · Coca-Cola");
    expect(await screen.findByRole("region", { name: /^Cours : / })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /^Portefeuille actif :/ })).not.toBeInTheDocument();
  });

  it("propose d'un clic les instruments négociables de ma liste de suivi, et le ticket repart dessus", async () => {
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/me/watchlist": () =>
          jsonResponse(200, {
            items: [
              {
                symbol: "KO",
                name: "Coca-Cola",
                assetClass: "EQUITY",
                addedAt: "2026-11-10T10:00:00Z",
              },
              // Absent du catalogue négociable : pas proposé
              { symbol: "INCONNU", name: null, assetClass: null, addedAt: "2026-11-11T10:00:00Z" },
            ],
            limit: 50,
          }),
      }),
    );
    await renderAppAt("/trade");
    const user = userEvent.setup();

    const picks = await screen.findByRole("list", { name: "Ma liste de suivi" });
    expect(within(picks).getAllByRole("button")).toHaveLength(1);
    await user.click(within(picks).getByRole("button", { name: "Choisir KO (Coca-Cola)" }));

    expect(await screen.findByRole("region", { name: /^Cours : / })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Instrument" })).toHaveValue("KO · Coca-Cola");
  });

  it("ignore un symbole inconnu ou non négociable reçu dans l'adresse", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade?symbol=INCONNU");

    // Sans instrument choisi : le portefeuille actif, pas un graphique vide (EXT-243, A.2 n° 5)
    expect(
      await screen.findByRole("region", { name: /^Portefeuille actif :/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Instrument" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Acheter" })).toBeDisabled();
  });

  it("montre le carnet simulé : fourchette, échelle, profondeur, séance et dernières minutes (EXT-75)", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade?symbol=KO");

    const book = await screen.findByRole("region", { name: "Carnet d'ordres" });
    expect(within(book).getByText("Simulé")).toBeInTheDocument();
    const ladder = await within(book).findByRole("table", {
      name: "Carnet d'ordres simulé de KO : quantités à l'achat et à la vente, par prix",
    });
    const rows = within(ladder).getAllByRole("row");
    // En-tête, quatre prix vendeurs puis deux prix acheteurs
    expect(rows).toHaveLength(7);
    expect(rows[1]).toHaveTextContent("100,093 490");
    expect(await readHint(userEvent.setup(), book, "À retenir")).toContain(
      "acheter 6 702 titres ferait monter le prix",
    );
    expect(
      within(book).getByRole("img", { name: /Profondeur du carnet simulé/ }),
    ).toBeInTheDocument();
    expect(within(book).getByRole("region", { name: "La séance" })).toHaveTextContent("Plus haut");
    expect(
      within(book).getByRole("table", { name: "Dernières minutes de cotation de KO" }),
    ).toHaveTextContent("+0,03");
    expect(
      within(book).getByRole("button", { name: "C'est quoi : Carnet d'ordres ?" }),
    ).toBeVisible();
  });

  it("dit le graphique indisponible sans empêcher de passer l'ordre", async () => {
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/market/instruments/KO": () =>
          jsonResponse(500, { title: "Erreur", status: 500, detail: "Fiche indisponible." }),
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    expect(await screen.findByText("Fiche indisponible.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Quantité"), "10");
    expect(screen.getByRole("button", { name: "Acheter 10 KO" })).toBeEnabled();
  });

  it("explique chaque champ du ticket et d'où vient chaque valeur de l'estimation (EXT-74)", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "10");
    const estimate = await screen.findByRole("region", { name: "Coût estimé" });
    for (const name of [
      "Prix estimé",
      "Montant",
      "Fourchette",
      "Glissement",
      "Frais de courtage",
    ]) {
      expect(
        await within(estimate).findByRole("button", { name: `C'est quoi : ${name} ?` }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "C'est quoi : Sens de l'ordre ?" })).toBeVisible();
    expect(normalizeSpaces(estimate.textContent)).toContain(
      "D'où viennent ces valeurs : dernier prix 100,00 USD (Réel différé,",
    );
    expect(normalizeSpaces(estimate.textContent)).toContain("fourchette de 5 pb et frais de 10 pb");
  });

  it("guide « Comment trader ici » avec les coûts en vigueur (EXT-74)", async () => {
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/market/trading-guide": () =>
          jsonResponse(200, {
            steps: [
              { title: "Le portefeuille et l'instrument", text: "Le portefeuille paie l'achat." },
              { title: "Envoyer, puis suivre", text: "Vous êtes prévenu à son exécution." },
            ],
            answers: [
              {
                question: "Puis-je vendre ce que je n'ai pas ?",
                answer: "Non : la vente à découvert n'est pas permise.",
              },
            ],
            costs: [
              {
                assetClass: "EQUITY",
                spreadBps: "5",
                commissionBps: "10",
                impactCoefficient: "0.5",
                maxParticipation: "0.05",
                defaultAnnualVolatility: "0.25",
                defaultDailyVolume: "1000000",
                version: 1,
              },
            ],
          }),
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Comment trader ici" }));
    const dialog = await screen.findByRole("dialog", { name: "Comment trader ici" });
    expect(await within(dialog).findByText("Le portefeuille et l'instrument")).toBeVisible();
    expect(dialog).toHaveTextContent("la vente à découvert n'est pas permise");
    const costs = within(dialog).getByRole("table");
    expect(within(costs).getByRole("row", { name: /Actions 5 pb 10 pb 0,5 5/ })).toBeVisible();
  });

  it("analyse un ordre : raison, coûts, résultat et risque au moment de l'ordre (EXT-76)", async () => {
    const order = fakeOrder({ side: "SELL", quantity: "5", filledQuantity: "5" });
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/orders": () => jsonResponse(200, [order]),
        [`GET /api/v1/orders/${order.id}/analysis`]: () =>
          jsonResponse(200, {
            order,
            reason: "Prendre la moitié du gain.",
            isReasonWritten: true,
            currency: "USD",
            result: {
              kind: "REALIZED",
              quantity: "5",
              entryPrice: "100",
              exitPrice: "110",
              grossAmount: "50",
              fees: "0.55",
              netAmount: "49.45",
              ratio: "0.1",
            },
            trades: [],
            lastPrice: "111",
          }),
        [`GET /api/v1/orders/${order.id}/executions`]: () =>
          jsonResponse(200, [
            {
              id: "e1",
              quantity: "5",
              price: "110",
              currency: "USD",
              notional: "550",
              commission: "0.55",
              spreadCost: "0.14",
              impactCost: "0.01",
              referencePrice: "110.03",
              modelVersion: "1.0.0",
              parametersVersion: 1,
              executedAt: "2026-11-11T15:00:00Z",
            },
          ]),
        [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk-snapshots`]: () =>
          jsonResponse(200, {
            referenceCurrency: "USD",
            snapshots: [
              {
                executionId: "e1",
                symbol: "KO",
                side: "SELL",
                quantity: "5",
                executedAt: "2026-11-11T15:00:00Z",
                measuredAt: "2026-11-11T15:00:01Z",
                value: { before: "10000", after: "10049" },
                exposure: { before: "0.30", after: "0.25" },
                weight: { before: "0.10", after: "0.05" },
                varRatio: { before: "0.012", after: "0.010" },
                varAmount: { before: "120", after: "100" },
                volatility: { before: "0.2", after: "0.18" },
                diversification: { before: 40, after: 38 },
              },
            ],
          }),
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Analyser l'ordre : Vente de 5 KO" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Analyse : Vente de 5 KO" });
    expect(await within(dialog).findByText(/Prendre la moitié du gain/)).toBeVisible();
    expect(dialog).toHaveTextContent("raison écrite");
    const text = normalizeSpaces(dialog.textContent);
    expect(text).toContain("Réalisé, avant frais");
    expect(text).toContain("50,00 USD");
    expect(text).toContain("49,45 USD");
    expect(text).toContain("0,70 USD");
    expect(text).toContain("10,0 % → 5,0 %");
    expect(text).toContain("40 → 38");
  });

  it("garde visible un seuil de protection saisi", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    const summary = await screen.findByText("Protéger (facultatif)");
    await user.click(summary);
    await user.type(screen.getByLabelText("Stop-loss (USD)"), "40");
    await user.click(summary);

    expect(summary.closest("details")).toHaveAttribute("open");
  });

  it("estime le coût, puis envoie l'ordre avec une clé d'envoi unique et annonce son exécution", async () => {
    const place = vi.fn<FakeHandler>(() => jsonResponse(201, fakeOrder()));
    stubPlatform(tradingHandlers({ "POST /api/v1/orders": place }));
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "10");
    const estimate = await screen.findByRole("region", { name: "Coût estimé" });
    expect(await within(estimate).findByText("Prix estimé")).toBeInTheDocument();
    expect(estimate).toHaveTextContent("91,44 USD");
    await user.click(screen.getByRole("button", { name: "Acheter 10 KO" }));

    await waitFor(() => {
      expect(place).toHaveBeenCalledTimes(1);
    });
    const [init] = place.mock.calls[0] ?? [];
    expect(headerOf(init, "Idempotency-Key")).toMatch(UUID_PATTERN);
    expect(sentJson(init)).toEqual({
      portfolioId: PORTFOLIO.id,
      symbol: "KO",
      side: "BUY",
      orderType: "MARKET",
      quantity: "10",
      timeInForce: "DAY",
    });
    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Ordre exécuté");
    });
  });

  it("relit les ordres une seule fois quand la réponse et le temps réel annoncent le même ordre", async () => {
    // La relecture lancée par la réponse est encore en cours quand l'avis temps réel arrive
    const pendingList: { calls: number; release?: () => void } = { calls: 0 };
    const listOrders = vi.fn<FakeHandler>(() => {
      pendingList.calls += 1;
      return pendingList.calls === 1
        ? jsonResponse(200, [])
        : new Promise<Response>((resolve) => {
            pendingList.release = () => {
              resolve(jsonResponse(200, [fakeOrder()]));
            };
          });
    });
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/orders": listOrders,
        "POST /api/v1/orders": () => jsonResponse(201, fakeOrder()),
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "10");
    await user.click(screen.getByRole("button", { name: "Acheter 10 KO" }));
    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledTimes(2);
    });
    act(() => {
      emitRealtime("/user/queue/orders", {
        orderId: fakeOrder().id,
        portfolioId: PORTFOLIO.id,
        symbol: "KO",
        status: "FILLED",
      });
    });
    act(() => {
      pendingList.release?.();
    });

    const orders = await screen.findByRole("table", { name: "Ordres du portefeuille" });
    await waitFor(() => {
      expect(orders).toHaveTextContent("Exécuté");
    });
    expect(listOrders).toHaveBeenCalledTimes(2);
  });

  it("garde la même clé si l'envoi du même ordre est répété après une coupure", async () => {
    const place = vi
      .fn<FakeHandler>()
      .mockImplementationOnce(() => {
        throw new TypeError("Failed to fetch");
      })
      .mockImplementation(() => jsonResponse(201, fakeOrder()));
    stubPlatform(tradingHandlers({ "POST /api/v1/orders": place }));
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "10");
    const button = screen.getByRole("button", { name: "Acheter 10 KO" });
    await user.click(button);
    await screen.findByText(/La plateforme ne répond pas/);
    await user.click(button);

    await waitFor(() => {
      expect(place).toHaveBeenCalledTimes(2);
    });
    const keys = place.mock.calls.map(([init]) => headerOf(init, "Idempotency-Key"));
    expect(keys[0]).toBe(keys[1]);
  });

  it("prévient qu'une place fermée fera attendre l'ordre", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade?symbol=AIR");

    expect(
      await screen.findByText(/Euronext Paris est fermée : l.ordre attendra son ouverture/),
    ).toBeInTheDocument();
  });

  it("vérifie le cours limite au pas de cotation avant tout envoi", async () => {
    const preview = vi.fn<FakeHandler>(() => jsonResponse(200, fakePreview()));
    stubPlatform(tradingHandlers({ "POST /api/v1/orders/preview": preview }));
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByLabelText("Type d'ordre"), "LIMIT");
    await user.type(screen.getByLabelText("Quantité"), "10");
    await user.type(screen.getByLabelText("Cours limite (USD)"), "91,005");

    expect(
      await screen.findByText("Le cours limite doit être un multiple de 0,01."),
    ).toBeInTheDocument();
    expect(preview).not.toHaveBeenCalled();
  });

  it("un clic sur le graphique donne la limite du ticket, sans rien envoyer (EXT-244)", async () => {
    const place = vi.fn<FakeHandler>(() => jsonResponse(201, fakeOrder()));
    stubPlatform(
      tradingHandlers({
        ...candleHandlers("KO", { D1: AIRBUS_DAILY_CANDLES }),
        "POST /api/v1/orders": place,
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    await screen.findByText(/il devient la limite de votre ticket/);
    act(() => {
      currentChart().click(90.349);
    });

    expect(await screen.findByLabelText("Cours limite (USD)")).toHaveValue("90,35");
    expect(screen.getByLabelText("Type d'ordre")).toHaveValue("LIMIT");
    expect(place).not.toHaveBeenCalled();
  });

  it("montre l'ordre en attente sur le graphique et le déplace d'un clic (EXT-244)", async () => {
    const pending = fakeOrder({
      status: "PENDING",
      filledQuantity: "0",
      remainingQuantity: "10",
      orderType: "LIMIT",
      limitPrice: "90",
    });
    let sent: unknown = null;
    stubPlatform(
      tradingHandlers({
        ...candleHandlers("KO", { D1: AIRBUS_DAILY_CANDLES }),
        "GET /api/v1/orders": () => jsonResponse(200, [pending]),
        [`PATCH /api/v1/orders/${pending.id}`]: (init) => {
          sent = sentJson(init);
          return jsonResponse(200, pending);
        },
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText("Clic au graphique"), pending.id);
    expect(currentChart().series[0]?.priceLines).toMatchObject([{ price: 90, title: "Achat 10" }]);
    act(() => {
      currentChart().click(89.5);
    });
    const dialog = await screen.findByRole("dialog", { name: "Modifier l'ordre KO" });
    expect(within(dialog).getByLabelText("Cours limite")).toHaveValue("89,50");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(sent).toMatchObject({ limitPrice: "89.50", version: 1 });
    });
  });

  it("explique le refus de l'estimation : vente à découvert fermée", async () => {
    stubPlatform(
      tradingHandlers({
        "POST /api/v1/orders/preview": () =>
          jsonResponse(422, {
            status: 422,
            code: "SHORT_SELLING_NOT_OPEN",
            detail:
              "La vente à découvert n'est pas ouverte dans cette version : vous détenez 0 KO.",
          }),
      }),
    );
    await renderAppAt("/trade?symbol=KO&side=SELL");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "5");

    expect(await screen.findByText(/La vente à découvert n'est pas ouverte/)).toBeInTheDocument();
  });

  it("confirme l'annulation même si l'avis temps réel a déjà retiré le bouton", async () => {
    // Le serveur prévient par WebSocket avant que la réponse HTTP n'arrive : la liste est relue,
    // l'ordre n'est plus en attente, son bouton « Annuler » disparaît
    const pending = fakeOrder({
      status: "PENDING",
      filledQuantity: "0",
      remainingQuantity: "10",
      averageFillPrice: null,
      orderType: "LIMIT",
      limitPrice: "90",
    });
    const cancelled = {
      ...pending,
      status: "CANCELLED" as const,
      statusDetail: "Annulé par vous.",
    };
    const state = { isCancelled: false, answer: undefined as (() => void) | undefined };
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/orders": () => jsonResponse(200, [state.isCancelled ? cancelled : pending]),
        [`POST /api/v1/orders/${pending.id}/cancel`]: () =>
          new Promise<Response>((resolve) => {
            state.answer = () => {
              resolve(jsonResponse(200, cancelled));
            };
          }),
      }),
    );
    await renderAppAt("/trade");
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Ordres du portefeuille" });
    await user.click(within(table).getByRole("button", { name: "Annuler l'ordre KO" }));
    state.isCancelled = true;
    act(() => {
      emitRealtime("/user/queue/orders", {
        orderId: pending.id,
        portfolioId: PORTFOLIO.id,
        symbol: "KO",
        status: "CANCELLED",
      });
    });
    await waitFor(() => {
      expect(within(table).queryByRole("button", { name: "Annuler l'ordre KO" })).toBeNull();
    });
    act(() => {
      state.answer?.();
    });

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Ordre annulé");
    });
  });

  it("annule un ordre en attente depuis la liste", async () => {
    const pending = fakeOrder({
      status: "PENDING",
      filledQuantity: "0",
      remainingQuantity: "10",
      averageFillPrice: null,
      orderType: "LIMIT",
      limitPrice: "90",
      statusReason: "LIMIT_NOT_REACHED",
      statusDetail: "Le cours n'a pas encore atteint votre limite.",
    });
    const cancel = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { ...pending, status: "CANCELLED", statusDetail: "Annulé par vous." }),
    );
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/orders": () => jsonResponse(200, [pending]),
        [`POST /api/v1/orders/${pending.id}/cancel`]: cancel,
      }),
    );
    await renderAppAt("/trade");
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Ordres du portefeuille" });
    // Le statut reste écrit ; son explication est derrière ⓘ (EXT-242, B.4)
    await user.click(
      within(table).getAllByRole("button", { name: "C'est quoi : ce statut" })[0] ?? table,
    );
    expect(await screen.findByText(/Le cours n'a pas encore atteint votre limite\./)).toBeVisible();
    await user.click(within(table).getByRole("button", { name: "Annuler l'ordre KO" }));

    await waitFor(() => {
      expect(cancel).toHaveBeenCalledTimes(1);
    });
  });

  it("joint une protection à un achat : stop-loss et take-profit envoyés avec l'ordre", async () => {
    const place = vi.fn<FakeHandler>(() => jsonResponse(201, fakeOrder()));
    stubPlatform(tradingHandlers({ "POST /api/v1/orders": place }));
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité", { exact: true }), "10");
    await user.type(screen.getByLabelText("Stop-loss (USD)", { exact: true }), "85");
    await user.type(screen.getByLabelText("Take-profit (USD)", { exact: true }), "100");
    await user.click(screen.getByRole("button", { name: "Acheter 10 KO" }));

    await waitFor(() => {
      expect(place).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(place.mock.calls[0]?.[0])).toMatchObject({
      side: "BUY",
      stopLossPrice: "85",
      takeProfitPrice: "100",
    });
  });

  it("signale les ventes déclenchées par une protection", async () => {
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/orders": () =>
          jsonResponse(200, [fakeOrder({ side: "SELL", source: "STOP_LOSS" })]),
      }),
    );
    await renderAppAt("/trade");

    const table = await screen.findByRole("table", { name: "Ordres du portefeuille" });
    expect(table).toHaveTextContent("Déclenché par le stop-loss");
  });

  it("dit la validité, le seuil franchi et le dernier changement de chaque ordre (EXT-231)", async () => {
    stubPlatform(
      tradingHandlers({
        "GET /api/v1/orders": () =>
          jsonResponse(200, [
            fakeOrder({
              orderType: "STOP_LIMIT",
              stopPrice: "90",
              limitPrice: "89.5",
              isStopTriggered: true,
              timeInForce: "GTC",
              status: "PENDING",
              filledQuantity: "0",
              remainingQuantity: "10",
              averageFillPrice: null,
              updatedAt: "2026-10-27T15:30:00Z",
            }),
          ]),
      }),
    );
    await renderAppAt("/trade");

    const table = await screen.findByRole("table", { name: "Ordres du portefeuille" });
    expect(within(table).getByRole("columnheader", { name: /Validité/ })).toBeInTheDocument();
    expect(table).toHaveTextContent("Jusqu'à annulation");
    expect(table).toHaveTextContent("seuil franchi");
    expect(table).toHaveTextContent("modifié le");
  });

  it("place le feu de risque juste après la quantité, avant les champs facultatifs (AUD-31)", async () => {
    stubPlatform(tradingHandlers());
    await renderAppAt("/trade?symbol=KO");

    const quantity = await screen.findByLabelText("Quantité");
    // Sans quantité, une seule phrase tient la place des deux cadres vides
    expect(
      screen.getByText(
        "Choisissez l'instrument et la quantité : le risque et le coût s'affichent ici.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("region", { name: "Feu de risque" })).toBeNull();
    await userEvent.type(quantity, "10");
    const light = await screen.findByRole("region", { name: "Feu de risque" });
    const cost = screen.getByRole("region", { name: "Coût estimé" });
    const reason = screen.getByText("Raison (facultatif)");
    const follows = (first: Node, second: Node) =>
      (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(quantity, light)).toBe(true);
    expect(follows(light, cost)).toBe(true);
    expect(follows(cost, reason)).toBe(true);
  });

  it("montre le feu de risque avant de confirmer : score, avant → après, raisons", async () => {
    const check = vi.fn<FakeHandler>(() => jsonResponse(200, fakePreTradeCheck()));
    stubPlatform(tradingHandlers({ "POST /api/v1/pre-trade-checks": check }));
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "10");
    const light = await screen.findByRole("region", { name: "Feu de risque" });

    expect(await within(light).findByText(/Feu orange · score 70 sur 100/)).toBeInTheDocument();
    const text = normalizeSpaces(light.textContent);
    expect(text).toContain("400,00 USD → 600,00 USD");
    expect(text).toContain("20,0 % → 30,0 %");
    expect(text).toContain("5 → 43 sur 100");
    expect(
      within(light).getByRole("list", { name: "Raisons du feu de risque" }).children,
    ).toHaveLength(2);
    expect(sentJson(check.mock.calls[0]?.[0])).toEqual({
      portfolioId: PORTFOLIO.id,
      symbol: "KO",
      side: "BUY",
      quantity: "10",
    });
    expect(screen.getByRole("button", { name: "Acheter 10 KO" })).toBeEnabled();
  });

  it("bloque l'envoi quand un seuil de blocage serait dépassé, et dit pourquoi", async () => {
    stubPlatform(
      tradingHandlers({
        "POST /api/v1/pre-trade-checks": () =>
          jsonResponse(
            200,
            fakePreTradeCheck({
              score: 100,
              light: "RED",
              isBlocked: true,
              reasons: [
                "Bloqué : KO : 20,0 % → 65,0 % du portefeuille, au-delà du seuil de blocage de 60 %.",
              ],
              usages: [
                {
                  kind: "MAX_POSITION_WEIGHT",
                  subject: "KO",
                  warningThreshold: "0.4000",
                  blockingThreshold: "0.6000",
                  before: "0.200000",
                  after: "0.650000",
                  score: 100,
                  level: "BLOCKING",
                  isBlocking: true,
                },
              ],
            }),
          ),
      }),
    );
    await renderAppAt("/trade?symbol=KO");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Quantité"), "40");
    const light = await screen.findByRole("region", { name: "Feu de risque" });

    expect(
      await within(light).findByText("Ordre bloqué par une limite de risque"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Acheter 40 KO" })).toBeDisabled();
    await user.click(within(light).getByRole("button", { name: "Pourquoi ?" }));
    const details = await screen.findByRole("dialog", { name: "Pourquoi ce feu ?" });
    expect(normalizeSpaces(details.textContent)).toContain("Part d'un instrument");
    expect(normalizeSpaces(details.textContent)).toContain("20,0 % → 65,0 %");
    expect(normalizeSpaces(details.textContent)).toContain("Avertissement 40 %");
    expect(normalizeSpaces(details.textContent)).toContain("Blocage 60 %");
    expect(normalizeSpaces(details.textContent)).toContain("bloque l'ordre");
  });
});
