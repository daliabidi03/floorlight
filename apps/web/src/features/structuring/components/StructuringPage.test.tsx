import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  ModelPortfolioResponse,
  ModelRiskResponse,
  PolicyResponse,
} from "@/shared/lib/api/generated/core-api";
import type { StructuredValuationResponse } from "@/shared/lib/api/generated/market-engine";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ANALYST = fakeAccount({
  roles: ["ANALYST"],
  permissions: ["structuring:manage", "structuring:read"],
});
const TRADER = fakeAccount({
  roles: ["TRADER"],
  permissions: ["structuring:read", "portfolio:manage"],
});
const ADMIN = fakeAccount({
  roles: ["ADMIN"],
  permissions: ["structuring:manage", "structuring:read", "diversification_policy:approve"],
});
const SPACES = /\s/g;
const flat = (text: string | null) => (text ?? "").replace(SPACES, " ");

const MODEL: ModelPortfolioResponse = {
  id: "model-1",
  name: "Cœur mondial",
  description: "Actions américaines et européennes",
  referenceCurrency: "USD",
  lines: [
    { symbol: "AAPL", weight: "0.6000" },
    { symbol: "AIR", weight: "0.4000" },
  ],
  isPublished: false,
  isMine: true,
  createdAt: "2026-11-17T10:00:00Z",
  publishedAt: null,
};

const RISK: ModelRiskResponse = {
  status: "COMPLETE",
  nominal: "100000",
  observations: 251,
  annualizedVolatility: 0.214,
  historicalVarRatio: 0.021,
  maxDrawdown: 0.183,
  sharpeRatio: 0.8,
  effectivePositions: 1.9,
  diversificationScore: 40,
  diversificationRatio: 1.21,
  allocations: [
    {
      dimension: "SECTOR",
      lines: [
        { key: "TECHNOLOGY", label: "Technologie", weight: 0.6 },
        { key: "INDUSTRIALS", label: "Industrie", weight: 0.4 },
      ],
    },
  ],
  hasSyntheticHistory: false,
};

const APPROVED: PolicyResponse = {
  id: "policy-1",
  name: "Pas plus de 30 % par secteur",
  description: "",
  status: "APPROVED",
  rules: [{ kind: "MAX_SECTOR_WEIGHT", target: null, threshold: "0.3000", severity: "WARN" }],
  reviewNote: null,
  isMine: false,
  createdAt: "2026-11-17T10:00:00Z",
};

function stub(account: typeof ANALYST, handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(account),
    "GET /api/v1/structuring/model-portfolios": () => jsonResponse(200, [MODEL]),
    "GET /api/v1/structuring/model-portfolios/model-1/risk": () => jsonResponse(200, RISK),
    "GET /api/v1/structuring/diversification-policies": () => jsonResponse(200, [APPROVED]),
    ...handlers,
  });
}

/** Un capital garanti sur Apple, tel que market-engine le valorise. */
function protectedValuation(): StructuredValuationResponse {
  return {
    kind: "CAPITAL_PROTECTED",
    symbol: "AAPL",
    name: "Apple Inc.",
    currency: "USD",
    days: 365,
    spot: { value: "100", origin: "LIVE_QUOTE", quoteSource: null, at: "2026-11-17T10:00:00Z" },
    volatility: {
      value: 0.2,
      isEntered: false,
      historical: 0.2,
      returnsCount: 251,
      firstDay: "2025-11-17",
      lastDay: "2026-11-16",
      sources: [],
      isSynthetic: false,
    },
    rate: {
      annual: 0.0375,
      continuous: 0.0368,
      isEntered: false,
      published: 0.0375,
      zone: "US",
      period: "2026-10",
      sources: [],
    },
    notional: 10_000,
    bondPrice: 9_638.6,
    optionPrice: 9.75,
    optionsCount: 37.1,
    issuerMargin: 0,
    participation: 0.371,
    coupon: null,
    payoff: [{ move: 0.2, product: 10_742, underlying: 12_000 }],
  };
}

describe("Structuration (EXT-145, EXT-146)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("compare les modèles, ouvre le premier et le publie", async () => {
    const user = userEvent.setup();
    const fetchSpy = stub(ANALYST, {
      "PUT /api/v1/structuring/model-portfolios/model-1/publication": () =>
        jsonResponse(200, { ...MODEL, isPublished: true }),
    });
    await renderAppAt("/structuring");

    // Un seul modèle : pas de tableau comparatif, son résumé du risque dit ses chiffres (EXT-250)
    const summary = await screen.findByLabelText("Résumé du risque");
    expect(flat(summary.textContent)).toContain("21,4 %");
    expect(flat(summary.textContent)).toContain("1,21");
    expect(
      screen.queryByRole("region", { name: "Comparaison des modèles" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Légende" })).toHaveTextContent("Technologie");
    await user.click(screen.getByRole("button", { name: "Publier" }));

    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(
          ([url, init]) => url.endsWith("/model-1/publication") && init?.method === "PUT",
        ),
      ).toBe(true);
    });
  });

  it("compare les modèles côte à côte dès qu'il y en a deux (EXT-250)", async () => {
    stub(ANALYST, {
      "GET /api/v1/structuring/model-portfolios": () =>
        jsonResponse(200, [MODEL, { ...MODEL, id: "model-2", name: "Second modèle" }]),
    });
    await renderAppAt("/structuring");

    const comparison = await screen.findByRole("region", { name: "Comparaison des modèles" });
    await waitFor(() => {
      expect(flat(comparison.textContent)).toContain("21,4 %");
    });
    expect(within(comparison).getByRole("button", { name: "Second modèle" })).toBeVisible();
  });

  it("construit un modèle dont les parts font 100 %", async () => {
    const user = userEvent.setup();
    const fetchSpy = stub(ANALYST, {
      "POST /api/v1/structuring/model-portfolios": () => jsonResponse(201, MODEL),
    });
    await renderAppAt("/structuring");

    // La construction est un onglet (EXT-236) : le bouton des portefeuilles y mène
    await user.click(await screen.findByRole("button", { name: "Construire un modèle" }));
    const dialog = await screen.findByRole("region", { name: "Paramètres du modèle" });
    await user.type(within(dialog).getByLabelText("Nom"), "Cœur mondial");
    await user.type(within(dialog).getByLabelText("Symbole 1"), "aapl");
    await user.type(within(dialog).getByLabelText("Part 1 (%)"), "60");
    await user.type(within(dialog).getByLabelText("Symbole 2"), "AIR");
    const submit = within(dialog).getByRole("button", { name: "Construire le modèle" });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Part 2 (%)"), "40");
    expect(within(dialog).getByRole("status")).toHaveTextContent("100");
    // L'aperçu dessine les parts saisies et dit que le total est juste
    const preview = screen.getByRole("region", { name: "Vue d'ensemble du modèle" });
    expect(preview).toHaveTextContent("Prêt à construire");
    expect(preview).toHaveTextContent("AAPL");
    await user.click(submit);

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(
        ([url, init]) => url.endsWith("/model-portfolios") && init?.method === "POST",
      );
      expect(sentJson(call?.[1])).toMatchObject({
        name: "Cœur mondial",
        referenceCurrency: "USD",
        lines: [
          { symbol: "AAPL", weight: "0.6000" },
          { symbol: "AIR", weight: "0.4000" },
        ],
      });
    });
  });

  it("le trader lit sans construire, et adopte une politique validée pour son portefeuille", async () => {
    const user = userEvent.setup();
    const fetchSpy = stub(TRADER, {
      "GET /api/v1/structuring/model-portfolios": () =>
        jsonResponse(200, [{ ...MODEL, isMine: false, isPublished: true }]),
      "GET /api/v1/portfolios": () =>
        jsonResponse(200, [
          { id: "contest-1", name: "Concours", referenceCurrency: "USD", kind: "COMPETITION" },
          { id: "portfolio-1", name: "Principal", referenceCurrency: "USD", kind: "PERSONAL" },
        ]),
      "POST /api/v1/structuring/diversification-policies/policy-1/adoptions": () =>
        new Response(null, { status: 204 }),
    });
    await renderAppAt("/structuring");

    await screen.findByLabelText("Résumé du risque");
    expect(screen.queryByRole("button", { name: "Construire un modèle" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publier" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Produits structurés" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Politiques" }));
    expect(await screen.findByText(/Chaque secteur : 30/)).toBeVisible();
    expect(screen.getByText(/Aucun ordre n'est passé/)).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Adopter" }));

    expect(await screen.findByText("Politique adoptée")).toBeVisible();
    const call = fetchSpy.mock.calls.find(([url]) => url.endsWith("/policy-1/adoptions"));
    expect(sentJson(call?.[1])).toEqual({ portfolioId: "portfolio-1" });
  });

  it("l'administration valide une politique proposée", async () => {
    const user = userEvent.setup();
    const fetchSpy = stub(ADMIN, {
      "GET /api/v1/structuring/diversification-policies": () =>
        jsonResponse(200, [{ ...APPROVED, status: "PROPOSED" }]),
      "POST /api/v1/structuring/diversification-policies/policy-1/review": () =>
        jsonResponse(200, APPROVED),
    });
    await renderAppAt("/structuring");

    await user.click(await screen.findByRole("tab", { name: "Politiques" }));
    expect(await screen.findByText("À valider")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Valider" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([url]) => url.endsWith("/policy-1/review"));
      expect(sentJson(call?.[1])).toEqual({ isApproved: true });
    });
  });

  it("dit quand rien n'est publié, et quand la liste ne se charge pas", async () => {
    stub(TRADER, { "GET /api/v1/structuring/model-portfolios": () => jsonResponse(200, []) });
    const { unmount } = await renderAppAt("/structuring");
    expect(await screen.findByText("Aucun portefeuille modèle pour l'instant")).toBeVisible();
    unmount();
    vi.unstubAllGlobals();

    stub(TRADER, {
      "GET /api/v1/structuring/model-portfolios": () =>
        jsonResponse(503, { title: "Indisponible", detail: "Le service ne répond pas." }),
    });
    await renderAppAt("/structuring");
    expect(await screen.findByText("Le service ne répond pas.")).toBeVisible();
  });

  it("décompose un capital garanti en obligation et calls", async () => {
    const user = userEvent.setup();
    const valuation: StructuredValuationResponse = {
      kind: "CAPITAL_PROTECTED",
      symbol: "AAPL",
      name: "Apple Inc.",
      currency: "USD",
      days: 365,
      spot: { value: "100", origin: "LIVE_QUOTE", quoteSource: null, at: "2026-11-17T10:00:00Z" },
      volatility: {
        value: 0.2,
        isEntered: false,
        historical: 0.2,
        returnsCount: 251,
        firstDay: "2025-11-17",
        lastDay: "2026-11-16",
        sources: [],
        isSynthetic: false,
      },
      rate: {
        annual: 0.0375,
        continuous: 0.0368,
        isEntered: false,
        published: 0.0375,
        zone: "US",
        period: "2026-10",
        sources: [],
      },
      notional: 10_000,
      bondPrice: 9_638.6,
      optionPrice: 9.75,
      optionsCount: 37.1,
      issuerMargin: 0,
      participation: 0.371,
      coupon: null,
      payoff: [{ move: 0.2, product: 10_742, underlying: 12_000 }],
    };
    const fetchSpy = stub(ANALYST, {
      "POST /api/v1/market/structured-products/valuations": () => jsonResponse(200, valuation),
    });
    await renderAppAt("/structuring");

    await user.click(await screen.findByRole("tab", { name: "Produits structurés" }));
    expect(
      screen.getByText("Simulation éducative — pas un conseil en investissement"),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Valoriser" }));

    const chain = await screen.findByRole("list", { name: "Décomposition du produit" });
    expect(flat(chain.textContent)).toContain("37,1 % de la hausse");
    expect(flat(chain.textContent)).toContain("9 638,60 USD");
    const call = fetchSpy.mock.calls.find(([url]) =>
      url.endsWith("/structured-products/valuations"),
    );
    expect(sentJson(call?.[1])).toMatchObject({
      kind: "CAPITAL_PROTECTED",
      symbol: "AAPL",
      days: 365,
    });
  });

  it("résume le risque, montre la répartition en anneau, ses parts à 100 %, et la méthode (EXT-235)", async () => {
    const user = userEvent.setup();
    stub(ANALYST);
    await renderAppAt("/structuring");

    // À gauche, les pastilles du risque ; à droite, l'anneau, sa légende en % et leur somme
    expect(await screen.findByRole("list", { name: "Légende" })).toBeVisible();
    expect(screen.getByLabelText("Résumé du risque")).toHaveTextContent("Volatilité annuelle");
    const ring = screen.getByRole("img", { name: /^Répartition par secteur, en anneau/ });
    expect(flat(ring.getAttribute("aria-label"))).toContain("Technologie 60,0 %");
    expect(flat(ring.getAttribute("aria-label"))).toContain("Industrie 40,0 %");
    const legend = screen.getByRole("list", { name: "Légende" });
    const shares = within(legend)
      .getAllByRole("listitem")
      .map((item) => Number(/([\d,]+) %/.exec(flat(item.textContent))?.[1]?.replace(",", ".")));
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(100, 6);
    expect(flat(ring.textContent)).toContain("100,0 %");

    // La méthode : ce que mesure chaque chiffre, et sa fiche de docs/formules.md
    await user.click(screen.getByRole("tab", { name: "Méthode" }));
    const method = screen.getByRole("region", { name: "Méthode et formules" });
    expect(method).toHaveTextContent("F-RSK-15");
    expect(method).toHaveTextContent("F-OPT-05");
  });

  it("dit que le serveur a validé les paramètres d'un produit, à côté du formulaire (EXT-235)", async () => {
    const user = userEvent.setup();
    stub(ANALYST, {
      "POST /api/v1/market/structured-products/valuations": () =>
        jsonResponse(200, protectedValuation()),
    });
    await renderAppAt("/structuring");

    await user.click(await screen.findByRole("tab", { name: "Produits structurés" }));
    expect(screen.getByText("Aucun produit valorisé")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Valoriser" }));

    expect(await screen.findByText("Paramètres validés par le serveur")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Paramètres du produit" })).toContainElement(
      screen.getByRole("button", { name: "Valoriser" }),
    );
  });
});
