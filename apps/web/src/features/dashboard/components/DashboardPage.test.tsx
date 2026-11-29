import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DashboardResponse } from "@/shared/lib/api/generated/core-api";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import {
  fakeJournalLine,
  fakePerformance,
  fakePortfolio,
  fakePosition,
  fakeRisk,
  fakeRiskLight,
} from "@/test/fake-portfolios";
import { fakeExecution } from "@/test/fake-transactions";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio({
  cash: "98080.00",
  investedValue: "1920.00",
  totalValue: "100000.00",
  openPositionCount: 2,
});
const POSITIONS = [
  fakePosition(),
  fakePosition({
    symbol: "AIR",
    currency: "EUR",
    marketValue: "800.00",
    unrealizedPnl: "-20.00",
    unrealizedPnlRatio: "-0.024390",
  }),
];
const AVAILABLE = [
  { code: "MARKETS_PLANET", label: "La planète des marchés" },
  { code: "PORTFOLIO_SUMMARY", label: "Mon portefeuille" },
  { code: "RISK_SUMMARY", label: "Risque du portefeuille" },
  { code: "POSITIONS", label: "Positions en direct" },
  { code: "RISK_ALERTS", label: "Alertes de risque" },
  { code: "POSITION_NEWS", label: "Actualités de mes positions" },
  { code: "RECENT_TRANSACTIONS", label: "Dernières transactions" },
] as const;
const SUMMARY = "Combien vaut mon portefeuille ?";
const TRANSACTIONS = "Qu'ai-je fait dernièrement ?";

function dashboard(
  codes: (typeof AVAILABLE)[number]["code"][],
  isDefault = false,
): DashboardResponse {
  return {
    widgets: AVAILABLE.filter((widget) => codes.includes(widget.code)).sort(
      (first, second) => codes.indexOf(first.code) - codes.indexOf(second.code),
    ),
    isDefault,
    available: [...AVAILABLE],
  };
}

/**
 * Le tableau de bord d'un client ; par défaut sur l'onglet « Mes widgets » (EXT-89), celui de la
 * grille personnalisable.
 */
const PORTFOLIOS_FAILED = /Vos portefeuilles ne se sont pas chargés : le tableau de bord/;

async function showDashboard(
  handlers: Record<string, FakeHandler>,
  path = "/dashboard?vue=detail&onglet=widgets",
) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    "GET /api/v1/portfolios": () => jsonResponse(200, [PORTFOLIO]),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk-alerts`]: () => jsonResponse(200, { alerts: [] }),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/performance`]: () =>
      jsonResponse(200, fakePerformance()),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/positions`]: (_init, url) =>
      jsonResponse(200, url.searchParams.get("status") === "OPEN" ? POSITIONS : []),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk-light`]: () => jsonResponse(200, fakeRiskLight()),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk`]: () => jsonResponse(200, fakeRisk()),
    "GET /api/v1/executions": () =>
      jsonResponse(200, { items: [fakeExecution()], page: 0, size: 5, totalCount: 1 }),
    ...handlers,
  });
  await renderAppAt(path);
}

function widgetTitles(): string[] {
  const list = screen.getByRole("list", { name: "Widgets du tableau de bord" });
  return within(list)
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

describe("Tableau de bord personnalisé (UI-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("écrit une variation de portefeuille à deux décimales, comme partout sur l'écran (AUD-30)", async () => {
    const small = { ...PORTFOLIO, profitSinceStart: "25.29", totalValue: "100025.29" };
    await showDashboard(
      {
        "GET /api/v1/portfolios": () => jsonResponse(200, [small]),
        [`GET /api/v1/portfolios/${PORTFOLIO.id}`]: () => jsonResponse(200, small),
      },
      "/dashboard?vue=detail&onglet=apercu",
    );

    expect(await screen.findByText("+0,03 % depuis l'ouverture")).toBeInTheDocument();
    expect(screen.queryByText("0,0 % depuis l'ouverture")).toBeNull();
  });

  it("montre les widgets du rôle, dans leur ordre, sur le premier portefeuille", async () => {
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"], true)),
    });

    expect(await screen.findByRole("heading", { level: 2, name: SUMMARY })).toBeInTheDocument();
    expect(widgetTitles()).toEqual([SUMMARY, TRANSACTIONS]);
    expect(await screen.findByText("Achat de 10 AAPL")).toBeInTheDocument();
    // Un montant d'argent a toujours ses deux décimales (CLAUDE.md §3) : 1823.5 → « 1 823,50 USD »
    expect(screen.getByText(/^1\s823,50\sUSD$/)).toBeInTheDocument();
  });

  it("déplace et retire un widget au clavier, et enregistre chaque changement", async () => {
    const replace = vi.fn<FakeHandler>((init) =>
      jsonResponse(200, {
        ...dashboard([]),
        widgets: (sentJson(init) as { widgets: string[] }).widgets.map((code) => ({
          code,
          label: AVAILABLE.find((widget) => widget.code === code)?.label ?? code,
        })),
      }),
    );
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"])),
      "PUT /api/v1/me/dashboard": replace,
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    await user.click(screen.getByRole("button", { name: "Descendre « Mon portefeuille »" }));

    await waitFor(() => {
      expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
        widgets: ["RECENT_TRANSACTIONS", "PORTFOLIO_SUMMARY"],
      });
    });
    expect(widgetTitles()).toEqual([TRANSACTIONS, SUMMARY]);
    await user.click(screen.getByRole("button", { name: "Retirer « Dernières transactions »" }));

    await waitFor(() => {
      expect(sentJson(replace.mock.calls[1]?.[0])).toEqual({ widgets: ["PORTFOLIO_SUMMARY"] });
    });
  });

  it("envoie les changements rapides un par un, le dernier état voulu en dernier", async () => {
    let releaseFirst: (response: Response) => void = () => undefined;
    const replace = vi
      .fn<FakeHandler>()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            releaseFirst = resolve;
          }),
      )
      .mockImplementation((init) =>
        jsonResponse(200, {
          ...dashboard([]),
          widgets: (sentJson(init) as { widgets: string[] }).widgets.map((code) => ({
            code,
            label: AVAILABLE.find((widget) => widget.code === code)?.label ?? code,
          })),
        }),
      );
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS", "RISK_ALERTS"])),
      "PUT /api/v1/me/dashboard": replace,
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));

    // Trois changements pendant que le premier enregistrement est encore en route
    await user.click(screen.getByRole("button", { name: "Retirer « Alertes de risque »" }));
    await user.click(screen.getByRole("button", { name: "Descendre « Mon portefeuille »" }));
    await user.click(screen.getByRole("button", { name: "Monter « Mon portefeuille »" }));
    expect(replace).toHaveBeenCalledTimes(1);
    releaseFirst(jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"])));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledTimes(2);
    });
    expect(sentJson(replace.mock.calls[1]?.[0])).toEqual({
      widgets: ["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"],
    });
    expect(widgetTitles()).toEqual([SUMMARY, TRANSACTIONS]);
  });

  it("déplace un widget par glisser-déposer", async () => {
    const replace = vi.fn<FakeHandler>(() =>
      jsonResponse(200, dashboard(["RECENT_TRANSACTIONS", "PORTFOLIO_SUMMARY"])),
    );
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"])),
      "PUT /api/v1/me/dashboard": replace,
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    // Les widgets eux-mêmes, enfants directs de la liste (pas les listes qu'ils contiennent)
    const [first, second] = Array.from(
      screen.getByRole("list", { name: "Widgets du tableau de bord" }).children,
    );
    const transfer = new Map<string, string>();
    const dataTransfer = {
      setData: (format: string, value: string) => transfer.set(format, value),
      getData: (format: string) => transfer.get(format) ?? "",
      effectAllowed: "",
    };

    if (first === undefined || second === undefined) {
      throw new Error("deux widgets attendus");
    }
    const handle = first.querySelector("[data-drag-handle]");
    if (handle === null) {
      throw new Error("poignée introuvable");
    }
    fireEvent.dragStart(handle, {
      dataTransfer: { ...dataTransfer, setDragImage: () => undefined },
    });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });

    await waitFor(() => {
      expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
        widgets: ["RECENT_TRANSACTIONS", "PORTFOLIO_SUMMARY"],
      });
    });
  });

  it("ajoute un widget permis et revient à la disposition par défaut", async () => {
    const replace = vi.fn<FakeHandler>(() =>
      jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RISK_ALERTS"])),
    );
    const reset = vi.fn<FakeHandler>(() =>
      jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"], true)),
    );
    await showDashboard({
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY"])),
      "PUT /api/v1/me/dashboard": replace,
      "DELETE /api/v1/me/dashboard": reset,
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    await user.selectOptions(screen.getByLabelText("Widget à ajouter"), "RISK_ALERTS");
    await user.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => {
      expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
        widgets: ["PORTFOLIO_SUMMARY", "RISK_ALERTS"],
      });
    });
    await user.click(screen.getByRole("button", { name: "Revenir à la disposition par défaut" }));

    await waitFor(() => {
      expect(reset).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByRole("heading", { level: 2, name: TRANSACTIONS }),
    ).toBeInTheDocument();
  });

  it("explique un tableau de bord vide et revient en arrière si l'enregistrement échoue", async () => {
    await showDashboard({
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY"])),
      "PUT /api/v1/me/dashboard": () =>
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    await user.click(screen.getByRole("button", { name: "Retirer « Mon portefeuille »" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: SUMMARY }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it("dit quand le tableau de bord est vide", async () => {
    await showDashboard({ "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard([])) });

    expect(await screen.findByText("Votre tableau de bord est vide")).toBeInTheDocument();
  });

  it("propose de réessayer si le tableau de bord ne se charge pas", async () => {
    const load = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
      )
      .mockReturnValue(jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY"])));
    await showDashboard({ "GET /api/v1/me/dashboard": load });
    const user = userEvent.setup();

    await screen.findByText("Le service est momentanément indisponible.", undefined, {
      timeout: 5000,
    });
    await user.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByRole("heading", { level: 2, name: SUMMARY })).toBeInTheDocument();
  });

  it("ouvre sur le Poste de commande : quatre chiffres, valeur, période, risque, derniers ordres (EXT-89, EXT-202)", async () => {
    const user = userEvent.setup();
    const performance = fakePerformance();
    await showDashboard(
      {
        "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["POSITIONS"], true)),
        [`GET /api/v1/portfolios/${PORTFOLIO.id}/performance`]: () =>
          jsonResponse(200, {
            ...performance,
            points: [
              { day: "2026-10-26", value: "99000.00" },
              { day: "2026-10-27", value: "97100.00" },
              { day: "2026-10-28", value: "100000.00" },
            ],
            returns: [
              { ...performance.returns[0], period: "ONE_MONTH", valueChange: "2900.00" },
              {
                ...performance.returns[0],
                period: "SINCE_START",
                startDay: "2026-10-26",
                valueChange: "1000.00",
                isSinceStart: true,
              },
            ],
          }),
        [`GET /api/v1/portfolios/${PORTFOLIO.id}/transactions`]: () =>
          jsonResponse(200, [
            fakeJournalLine({
              id: "achat",
              kind: "BUY",
              symbol: "KO",
              quantity: "10",
              amount: "-600.00",
              occurredAt: "2026-10-27T10:00:00Z",
            }),
            fakeJournalLine({
              id: "vente",
              kind: "SELL",
              symbol: "KO",
              quantity: "10",
              amount: "642.17",
              realizedPnl: "42.17",
              occurredAt: "2026-10-28T10:00:00Z",
            }),
          ]),
        [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk-snapshots`]: () =>
          jsonResponse(200, { referenceCurrency: "USD", snapshots: [] }),
      },
      "/dashboard?vue=detail",
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Admin" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("tab", { name: "Poste de commande", selected: true }),
    ).toBeVisible();
    // EXT-202 : quatre chiffres ; le P&L avec sa courbe des trois points, le score de risque et son feu
    const figures = await screen.findByRole("region", {
      name: "Le portefeuille en quatre chiffres",
    });
    expect(
      await within(figures).findByRole("img", {
        name: /Valeur du portefeuille sur 3 jours ouvrés/,
      }),
    ).toBeVisible();
    expect(within(figures).getByText("70 / 100")).toBeVisible();
    expect(within(figures).getByText("Feu orange")).toBeVisible();
    // La valeur en très grand ; la variation du mois, calculée par le serveur. Sous les quatre
    // chiffres, elle se lit à l'approche, une fois le premier écran lu (AUD-13)
    const value = await screen.findByRole("region", { name: /Valeur du portefeuille/ });
    expect(within(value).getByText(/^\+2\s900,00\sUSD/)).toBeInTheDocument();
    // Depuis l'ouverture : la courbe repart du premier point
    await user.click(within(value).getByRole("button", { name: "Tout, depuis l'ouverture" }));
    expect(within(value).getByRole("button", { name: "Tout, depuis l'ouverture" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(value).getByText(/depuis l'ouverture, le 26\/10\/2026/)).toBeInTheDocument();
    // Une période que le serveur ne calcule pas encore n'est pas proposée
    expect(within(value).getByRole("button", { name: "5A, 5 ans" })).toBeDisabled();
    // Le risque du portefeuille (EXT-211) : les limites en chiffres, sans phrase ; la lecture derrière ⓘ
    expect(await screen.findByRole("heading", { name: "Risque du portefeuille" })).toBeVisible();
    const risk = screen.getByRole("region", { name: "Risque du portefeuille" });
    const limits = within(risk).getByRole("table", { name: "Limites les plus sollicitées" });
    const [, coca] = within(limits).getAllByRole("row");
    if (coca === undefined) {
      throw new Error("la limite de KO est attendue");
    }
    expect(within(coca).getByRole("rowheader")).toHaveTextContent("KO");
    expect(coca).toHaveTextContent(/45,0\s%, au-delà de l'avertissement40\s%60\s%/);
    expect(within(risk).queryByText(/du portefeuille, au-delà du seuil/)).not.toBeInTheDocument();
    expect(await readHint(user, risk, "À retenir")).toMatch(
      /^Une limite dépasse son seuil d'avertissement ou s'en approche \(score 70 sur 100\)/,
    );
    // Le panneau « Activité » (EXT-211) : les positions d'abord, puis les derniers ordres ; la vente
    // porte son résultat, signé
    const activity = screen.getByRole("region", { name: "Activité" });
    expect(
      within(activity).getByRole("tab", { name: "Positions ouvertes", selected: true }),
    ).toBeVisible();
    expect(
      await within(activity).findByRole("table", { name: "Positions ouvertes en direct" }),
    ).toBeVisible();
    await user.click(within(activity).getByRole("tab", { name: "Derniers ordres" }));
    const history = await within(activity).findByRole("table", {
      name: "Derniers ordres exécutés du portefeuille",
    });
    const [, sale, purchase] = within(history).getAllByRole("row");
    if (sale === undefined || purchase === undefined) {
      throw new Error("les deux ordres sont attendus");
    }
    expect(within(sale).getByText("Vente")).toBeVisible();
    expect(within(sale).getByText(/^\+42,17\sUSD$/)).toBeVisible();
    expect(within(purchase).getByText("Achat")).toBeVisible();
  });

  it("dit quel risque le portefeuille prend : feu, raisons, VaR avec confiance et horizon", async () => {
    await showDashboard({
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["RISK_SUMMARY"])),
    });

    // Le contenu arrive d'abord : la carte en attente des portefeuilles est alors remplacée
    expect(await screen.findByText("Feu orange · score 70 sur 100")).toBeInTheDocument();
    const widget = screen.getByRole("region", { name: "Quel risque est-ce que je prends ?" });
    expect(within(widget).getByText("VaR 95 % à 1 jour (historique)")).toBeInTheDocument();
    expect(
      await within(widget).findByText(/^152,34\sUSD, soit 1,52\s% de la valeur$/),
    ).toBeInTheDocument();
    expect(
      within(within(widget).getByRole("list", { name: "Raisons du feu de risque" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(2);
    expect(
      within(widget).getByText(/une limite dépasse son seuil d'avertissement ou s'en approche/),
    ).toBeInTheDocument();
  });

  it("suit les positions en direct et lie l'actualité aux instruments détenus", async () => {
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["POSITIONS", "POSITION_NEWS"])),
    });

    const table = await screen.findByRole("table", { name: "Positions ouvertes en direct" });
    const positions = screen.getByRole("region", {
      name: "Que valent mes positions en ce moment ?",
    });
    expect(positions).toContainElement(table);
    expect(within(positions).getByText(/^KO est votre plus grosse position .*\.$/)).toBeVisible();
    expect(await readHint(userEvent.setup(), positions, "À retenir")).toMatch(
      /^KO est votre plus grosse position .* ; 1 position sur 2 en gain latent\.$/,
    );

    const article = await screen.findByRole("link", { name: /Coca-Cola CEO/ });
    const news = screen.getByRole("region", { name: "Que dit l'actualité de mes positions ?" });
    expect(news).toContainElement(article);
    expect(article).toHaveAttribute("target", "_blank");
    expect(within(news).getByText("Concerne :")).toBeInTheDocument();
    expect(
      within(news).getByText(/^1 de vos 2 positions a des titres récents/),
    ).toBeInTheDocument();
  });

  it("dit l'erreur d'un widget et propose de réessayer, sans gêner les autres", async () => {
    const unavailable = () =>
      jsonResponse(503, {
        title: "Service indisponible",
        status: 503,
        detail: "Le calcul du risque est indisponible pour le moment : réessayez dans un instant.",
        code: "RISK_UNAVAILABLE",
      });
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["RISK_SUMMARY", "POSITION_NEWS", "POSITIONS"])),
      [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk-light`]: unavailable,
      "GET /api/v1/market/news": () =>
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Les actualités sont indisponibles pour le moment.",
          code: "SERVICE_UNAVAILABLE",
        }),
    });

    expect(
      await screen.findByText(
        "Le calcul du risque est indisponible pour le moment : réessayez dans un instant.",
        undefined,
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Les actualités sont indisponibles pour le moment.", undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Réessayer" })).toHaveLength(2);
    // Les positions, elles, s'affichent
    expect(
      await screen.findByRole("table", { name: "Positions ouvertes en direct" }),
    ).toBeInTheDocument();
  });

  it("donne toute la ligne aux tableaux ; deux listes courtes partagent une ligne, une seule la prend", async () => {
    await showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(
          200,
          dashboard([
            "POSITIONS",
            "RISK_ALERTS",
            "POSITION_NEWS",
            "RECENT_TRANSACTIONS",
            "RISK_SUMMARY",
          ]),
        ),
    });

    const list = await screen.findByRole("list", { name: "Widgets du tableau de bord" });
    const [positions, alerts, news, transactions, risk] = Array.from(list.children);
    expect(positions).toHaveClass("lg:col-span-2");
    expect(alerts).not.toHaveClass("lg:col-span-2");
    expect(news).not.toHaveClass("lg:col-span-2");
    expect(transactions).toHaveClass("lg:col-span-2");
    // Seule en dernier, une demi-ligne prend toute la ligne : aucun trou dans la grille
    expect(risk).toHaveClass("lg:col-span-2");
  });

  it("sans portefeuille à gérer, parle des marchés et met la planète en tête", async () => {
    const analyst = fakeAccount({ roles: ["ANALYST"], permissions: ["market:read"] });
    stubPlatform({
      ...sessionHandlers(analyst),
      ...marketHandlers(),
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["MARKETS_PLANET"], true)),
    });
    await renderAppAt("/dashboard?vue=detail");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Admin" }),
    ).toBeInTheDocument();
    // La séance est dans la pastille de la barre du haut (EXT-132) : le tableau de bord ne la répète plus
    expect(screen.queryByRole("region", { name: "Séance" })).not.toBeInTheDocument();
    // EXT-201 : sans portefeuille, les widgets de marché sont repliés dans « Mes widgets »
    await userEvent.setup().click(await screen.findByRole("button", { name: "Mes widgets" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Où les marchés sont-ils ouverts en ce moment ?",
      }),
    ).toBeInTheDocument();
    const cities = await screen.findByRole("group", { name: "Villes de la carte" });
    // Le nom lu commence par le texte visible (WCAG 2.5.3) : pas d'aria-label qui le remplace
    for (const city of within(cities).getAllByRole("button")) {
      expect(city).not.toHaveAttribute("aria-label");
      expect(city).toHaveAccessibleName(/^.+, \d+ marchés? ouverts? sur \d+$/);
    }
  });

  it("dit ce qui compte maintenant, chaque ligne menant au geste à faire", async () => {
    await showDashboard(
      {
        "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["POSITIONS"], true)),
        [`POST /api/v1/portfolios/${PORTFOLIO.id}/visits`]: () =>
          jsonResponse(200, {
            previousVisitAt: "2026-11-05T21:04:00Z",
            valueChange: "120.40",
            referenceCurrency: "USD",
            tradeCount: 3,
          }),
      },
      "/dashboard?vue=detail",
    );

    // EXT-202 : sous le Poste de commande, repliée, à un clic
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Ce qui compte maintenant" }));
    const briefing = await screen.findByRole("region", { name: /Ce qui compte maintenant/ });

    expect(await within(briefing).findByText(/3 ordres exécutés/)).toBeVisible();
    expect(within(briefing).getByRole("link", { name: "Voir l'historique" })).toHaveAttribute(
      "href",
      "/transactions",
    );
  });

  it("sans portefeuille, une seule invitation remplace les cartes vides", async () => {
    await showDashboard({
      "GET /api/v1/portfolios": () => jsonResponse(200, []),
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["MARKETS_PLANET", "POSITIONS", "RISK_SUMMARY"], true)),
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Admin" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ouvrir un portefeuille" })).toBeVisible();
    // EXT-201 : les widgets sont repliés dans « Mes widgets »
    await userEvent.setup().click(await screen.findByRole("button", { name: "Mes widgets" }));
    await screen.findByRole("list", { name: "Widgets du tableau de bord" });
    expect(widgetTitles()).toEqual(["Où les marchés sont-ils ouverts en ce moment ?"]);
  });

  it("le pouls du Poste de commande garde les plus fortes variations de chaque classe (EXT-202)", async () => {
    await showDashboard({ ...quoteHandlers() }, "/dashboard?vue=detail");

    const pulse = await screen.findByRole("region", { name: "Pouls du marché" });
    const equities = await within(pulse).findByRole("region", { name: "Actions" });
    // AIR (-1,16 %) bouge plus que KO (+0,25 %) : il vient en premier (KO le précède au catalogue)
    await within(equities).findByRole("link", { name: /^AIR/ });
    expect(
      within(equities)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/markets/AIR", "/markets/KO"]);
    expect(within(pulse).getByRole("link", { name: "Tous les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });

  it("quand les portefeuilles ne se chargent pas, le dit hors du repli et propose de réessayer (EXT-201)", async () => {
    const portfolios = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
      )
      .mockReturnValue(jsonResponse(200, [PORTFOLIO]));
    await showDashboard({ "GET /api/v1/portfolios": portfolios }, "/dashboard?vue=detail");

    const message = await screen.findByText(PORTFOLIOS_FAILED, undefined, { timeout: 5000 });
    const failure = message.closest<HTMLElement>("[role='alert']");
    expect(failure).not.toBeNull();
    // Visible sans rien ouvrir : la panne n'est pas cachée dans un repli
    expect(failure).toBeVisible();
    await userEvent
      .setup()
      .click(within(failure ?? document.body).getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByRole("tab", { name: "Poste de commande" })).toBeInTheDocument();
    expect(screen.queryByText(PORTFOLIOS_FAILED)).not.toBeInTheDocument();
  });

  it("un superviseur voit la plateforme d'un coup d'œil, avec les écrans où agir", async () => {
    const admin = fakeAccount({
      roles: ["ADMIN"],
      permissions: ["market:read", "supervision:read", "market_data:manage", "statistics:read"],
    });
    stubPlatform({
      ...sessionHandlers(admin),
      ...marketHandlers(),
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["MARKETS_PLANET"], true)),
      "GET /api/v1/market/data-sources": () => jsonResponse(200, []),
      // Les clients réels, comme la page Statistiques (EXT-242) : sans ce filtre, l'API comptait
      // aussi la démonstration et les parcours (236 « actifs » le 26/11)
      "GET /api/v1/admin/statistics": (_, url) =>
        jsonResponse(200, {
          activeClients:
            url.searchParams.get("population") === "REAL"
              ? { today: 12, last7Days: 48, last30Days: 90 }
              : { today: 236, last7Days: 1787, last30Days: 1900 },
          days: [{ day: "2026-11-06", ordersPlaced: 64, ordersFilled: 62, ordersRejected: 0 }],
        }),
      "GET /api/v1/admin/supervision": () =>
        jsonResponse(200, {
          metrics: {
            isAvailable: true,
            services: [
              {
                job: "core-api",
                isUp: true,
                availability24h: 1,
                requestsPerSecond: 3,
                errorRatio: 0,
                p95LatencyMilliseconds: 40,
              },
            ],
            apiP95LatencyMilliseconds: 80,
            apiLatencyTargetMilliseconds: 300,
          },
          sources: [
            {
              code: "NEWS",
              name: "Actualités",
              state: "DEGRADED",
              lastSuccessAt: null,
              detail: null,
              instruments: null,
              realPrices: null,
            },
          ],
          database: { sizeBytes: 1, isQueryTrackingAvailable: false, slowQueries: [] },
          checkedAt: "2026-11-06T10:00:00Z",
        }),
    });
    await renderAppAt("/dashboard?vue=detail");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Admin" }),
    ).toBeInTheDocument();
    // L'objectif dit ce que fait un superviseur ici, pas « votre argent »
    expect(
      screen.getByText("Vérifier la santé de la plateforme, puis le portefeuille d'exemple."),
    ).toBeVisible();
    const glance = await screen.findByRole("region", { name: "En un coup d'œil" });
    expect(await within(glance).findByText("1/1")).toBeVisible();
    expect(await within(glance).findByText("62 exécutés, 0 refusés.")).toBeVisible();
    expect(within(glance).getByText("48 sur 7 jours, clients réels seulement.")).toBeVisible();
    expect(within(glance).getByRole("link", { name: "Voir les sources" })).toHaveAttribute(
      "href",
      "/admin/market-data",
    );
    // Le nombre de sources à revoir reste visible ; leurs noms, souvent longs, derrière ⓘ
    // Le nombre n'apparaît qu'une fois la supervision et les sources lues (EXT-241, V-22)
    const review = await within(glance).findByText(/^À revoir : 1 source/);
    expect(await readHint(userEvent.setup(), review, "À revoir")).toBe("Actualités (dégradée).");
  });

  it("garde l'explication repliée, et l'ouvre à la demande", async () => {
    const user = userEvent.setup();
    await showDashboard({
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["POSITIONS"], true)),
    });

    const guide = await screen.findByRole("button", { name: "Lire cet écran" });
    expect(screen.queryByText(/une visite compte après 30 minutes/)).not.toBeInTheDocument();
    await user.click(guide);

    expect(screen.getByText(/une visite compte après 30 minutes/)).toBeVisible();
  });
});
