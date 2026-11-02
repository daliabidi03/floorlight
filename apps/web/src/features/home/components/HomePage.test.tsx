import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { catalogueQueryOf } from "@/features/markets/utils/catalogue-query";
import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { homeHandlers, overviewHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

// Le portail sous l'ouverture est un fichier JavaScript à part : chargé d'avance pour les tests
import "./HomeMarkets";

function visitorPlatform(overrides = {}) {
  return stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...overviewHandlers(overrides) });
}

function region(name: string | RegExp) {
  return screen.findByRole("region", { name });
}

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("page d'accueil, portail de marché vivant (refonte 2, ADR-022)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ouvre sur une phrase, les vrais chiffres de la plateforme et l'inscription gratuite", async () => {
    visitorPlatform();
    await renderAppAt("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "La salle de marché, en direct." }),
    ).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "La salle de marché, en direct." });
    await waitFor(() => {
      expect(normalized(hero.textContent)).toContain("instruments1 082");
    });
    expect(normalized(hero.textContent)).toContain("places de cotation30");
    expect(normalized(hero.textContent)).toContain("sources officielles21");
    expect(within(hero).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(within(hero).getByText("0 €, sans carte bancaire")).toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: "Découvrir comment ça marche" })).toHaveAttribute(
      "href",
      "/discover",
    );
  });

  it("résume les marchés : un indice réservé aux inscrits est nommé sans aucun chiffre", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const summary = await region("Résumé des marchés");
    const indices = await within(summary).findByRole("region", { name: "Indices majeurs" });
    const spx = within(indices).getByRole("button", { name: /S&P 500/ });
    expect(spx).toBeDisabled();
    expect(within(spx).getByText("Réservé aux inscrits")).toBeInTheDocument();
    // Aucun cours écrit : aucun nombre à décimales
    expect(normalized(spx.textContent)).not.toMatch(/\d,\d/);
    // Le TUNINDEX, simulé, est montré en grand d'office
    const tunindex = within(indices).getByRole("button", { name: /TUNINDEX/ });
    expect(tunindex).toHaveAttribute("aria-pressed", "true");
    expect(normalized(tunindex.textContent)).toContain("9 090,00");
    expect(within(tunindex).getByText("en hausse de")).toBeInTheDocument();
    const chart = within(summary).getByRole("region", { name: /TUNINDEX/ });
    expect(normalized(chart.textContent)).toContain("+1,00 %");
    expect(within(chart).getByText("Simulé")).toBeInTheDocument();
    expect(
      within(summary).getByText(
        "Depuis la clôture de la veille, 1 indice sur 1 monte ; le plus fort mouvement : TUNINDEX, qui monte de 1,00 %.",
      ),
    ).toBeInTheDocument();
  });

  it("une carte de taux, choisie, passe dans le grand graphique avec son écart en points", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const summary = await region("Résumé des marchés");
    const cards = await within(summary).findByRole("list", {
      name: "Devises, matières premières et taux",
    });
    await userEvent.click(
      within(cards).getByRole("button", { name: /Taux à 10 ans des États-Unis/ }),
    );

    const chart = await within(summary).findByRole("region", {
      name: /Taux à 10 ans des États-Unis/,
    });
    expect(normalized(chart.textContent)).toContain("4,52 %");
    expect(normalized(chart.textContent)).toContain("+0,05 pt");
    expect(within(cards).getByRole("button", { name: /Or/ })).toBeDisabled();
  });

  it("classe chaque marché ; un marché réservé aux inscrits le dit et propose l'inscription", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const markets = await region("Marchés");
    const gainers = await within(markets).findByRole("list", {
      name: "Plus fortes hausses : Actions",
    });
    const card = within(gainers).getByRole("link", { name: /AB/ });
    expect(card).toHaveAttribute("href", "/markets/AB");
    expect(normalized(card.textContent)).toContain("+5,00 %");
    const active = within(markets).getByRole("list", { name: "Plus actifs : Actions" });
    expect(normalized(active.textContent)).toContain("Activité × 2,5 de l'habitude");
    expect(normalized(markets.textContent)).toContain(
      "885 autres instruments de ce marché viennent de fournisseurs réservés aux inscrits",
    );

    // « Voir tout » ouvre l'écran Marchés déjà filtré : son paramètre est « classe »
    const all = within(markets).getByRole("link", { name: "Voir tout : Actions" });
    const target = new URL(all.getAttribute("href") ?? "", "http://localhost");
    expect(catalogueQueryOf(target.searchParams).assetClass).toBe("EQUITY");

    await userEvent.click(within(markets).getByRole("tab", { name: "Devises" }));
    expect(
      await within(markets).findByText("Devises : cours réservés aux inscrits"),
    ).toBeInTheDocument();
    expect(within(markets).getByRole("link", { name: "Créer un compte gratuit" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("montre les actualités en grille, avec leur source, et les filtre par classe d'actifs", async () => {
    const fetchSpy = visitorPlatform();
    await renderAppAt("/");

    const news = await region("Actualités");
    const title = await within(news).findByRole("link", {
      name: /La BCE maintient ses taux directeurs/,
    });
    expect(title).toHaveAttribute("href", "https://www.ecb.europa.eu/press/pr/1");
    expect(title).toHaveAttribute("target", "_blank");
    expect(within(news).getByRole("link", { name: "EURUSD" })).toHaveAttribute(
      "href",
      "/markets/EURUSD",
    );

    await userEvent.click(within(news).getByRole("radio", { name: "Devises" }));
    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(([input]) =>
          input.includes("/api/v1/market/public/news?limit=9&assetClass=FOREX"),
        ),
      ).toBe(true);
    });
  });

  it("une personne connectée lit tous les cours, et ouvre le simulateur", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ displayName: "Inès" })),
      ...homeHandlers(),
      ...overviewHandlers(),
    });
    await renderAppAt("/");

    const summary = await region("Résumé des marchés");
    const indices = await within(summary).findByRole("region", { name: "Indices majeurs" });
    const spx = await within(indices).findByRole("button", { name: /S&P 500/ });
    expect(spx).toBeEnabled();
    expect(within(spx).getByText("en baisse de")).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("link", { name: "Ouvrir le simulateur" })
        .every((link) => link.getAttribute("href") === "/dashboard"),
    ).toBe(true);
  });

  it("un résumé illisible le dit et propose de réessayer ; les autres sections restent", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/overview/summary": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
    });
    await renderAppAt("/");

    const summary = await region("Résumé des marchés");
    expect(
      await within(summary).findByText("Le résumé des marchés n'a pas pu être lu."),
    ).toBeInTheDocument();
    expect(within(summary).getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
    expect(await region("Actualités")).toBeInTheDocument();
  });

  it("un marché sans mouvement le dit au lieu de cartes vides", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/overview/movers": () =>
        jsonResponse(200, {
          period: "ONE_DAY",
          assetClass: "EQUITY",
          marketCode: null,
          measured: 3,
          restricted: 0,
          measuredAt: null,
          gainers: [],
          losers: [],
          mostActive: [],
          mostVolatile: [],
        }),
    });
    await renderAppAt("/");

    const markets = await region("Marchés");
    expect(
      await within(markets).findByText("Aucune hausse depuis la clôture de la veille."),
    ).toBeInTheDocument();
    expect(
      within(markets).getByText(
        "Aucun instrument ne bouge depuis la clôture de la veille dans cette sélection.",
      ),
    ).toBeInTheDocument();
  });

  it("montre les stratégies testées sur cinq ans, avec leurs mesures et leur courbe", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const strategies = await region("Stratégies");
    const cards = await within(strategies).findByRole("list", {
      name: "Stratégies de la bibliothèque",
    });
    expect(within(cards).getAllByRole("article")).toHaveLength(2);
    expect(normalized(strategies.textContent)).toContain("Bon du Trésor américain 2035 (UST-2035)");
    expect(normalized(cards.textContent)).toContain("+4,20 %");
    expect(normalized(cards.textContent)).toContain("-18,3 %");
    expect(
      within(strategies).getByText(/« Achat-conservation » a le mieux rendu \(\+4,2 %\)/),
    ).toBeInTheDocument();
  });

  it("dit que la vitrine des stratégies se calcule encore, sans erreur", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/overview/strategies": () =>
        jsonResponse(404, { status: 404, code: "SHOWCASE_NOT_READY", detail: "En cours" }),
    });
    await renderAppAt("/");

    const strategies = await region("Stratégies");
    expect(
      await within(strategies).findByText(/se calculent quelques minutes après le démarrage/),
    ).toBeInTheDocument();
    expect(within(strategies).queryByRole("button", { name: /Réessayer/ })).not.toBeInTheDocument();
  });

  it("le calendrier de l'accueil est court : les prochaines publications et un lien vers tout", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const calendar = await within(await region("Économie")).findByRole("region", {
      name: "Calendrier économique",
    });
    const events = await within(calendar).findByRole("list", { name: "Prochaines publications" });
    expect(within(events).getAllByRole("listitem").length).toBeLessThanOrEqual(4);
    expect(within(calendar).getByRole("link", { name: "Tout le calendrier" })).toHaveAttribute(
      "href",
      "/markets#economie",
    );
    // Les calendriers à consulter sur place restent sur l'écran Marchés
    expect(
      within(calendar).queryByText("Autres calendriers officiels, à consulter sur place"),
    ).not.toBeInTheDocument();
  });

  it("colore la carte de l'inflation par classes et la dit aussi en tableau", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const economy = await region("Économie");
    expect(
      await within(economy).findByRole("img", {
        name: /l'inflation médiane des 3 pays publiés est de 6,1 %/,
      }),
    ).toBeInTheDocument();
    expect(within(economy).getByRole("list", { name: "Légende de la carte" })).toHaveTextContent(
      "plus de 20 %",
    );
    await userEvent.click(
      within(economy).getByRole("button", { name: "Voir les pays en tableau" }),
    );
    const rows = within(economy).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Argentine");
    expect(
      within(economy).getByText(/Banque mondiale, World Development Indicators/),
    ).toBeInTheDocument();
  });

  it("l'onglet Économie montre les chiffres officiels, lus sur la route publique", async () => {
    const fetchSpy = visitorPlatform();
    await renderAppAt("/");

    const markets = await region("Marchés");
    await userEvent.click(within(markets).getByRole("tab", { name: "Économie" }));
    expect(
      await within(markets).findByRole("region", {
        name: "Derniers chiffres macroéconomiques par zone",
      }),
    ).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([input]) =>
        input.includes("/api/v1/market/public/macro-indicators"),
      ),
    ).toBe(true);
  });
});
