import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { catalogueQueryOf } from "@/features/markets/utils/catalogue-query";
import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { sourceGroupAnchor } from "@/features/sources/utils/source-groups";
import { METHOD_ANCHORS } from "@/features/sources/utils/methods";
import {
  FAKE_PUBLIC_SOURCES,
  FAKE_WORLD_INFLATION,
  homeHandlers,
  overviewHandlers,
} from "@/test/fake-home";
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
      screen.getByRole("heading", { level: 1, name: "Voyez clair dans les marchés." }),
    ).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "Voyez clair dans les marchés." });
    await waitFor(() => {
      expect(normalized(hero.textContent)).toContain("sur 1 082 actions");
    });
    expect(normalized(hero.textContent)).toContain("de 30 places");
    // Chaque chiffre a son origine : ici, le calcul de Floorlight, expliqué sur la page Sources
    expect(
      within(hero).getByRole("link", {
        name: "Source : calcul de Floorlight, méthode « Instruments, places et sources »",
      }),
    ).toHaveAttribute("href", "/sources#methode-catalogue");
    expect(within(hero).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(within(hero).getByText("0 €, sans carte bancaire")).toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: "Voir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
    // Sous la planète, son alternative en mots : les places ouvertes, sans accord à deviner
    await waitFor(() => {
      expect(normalized(hero.textContent)).toContain("Places ouvertes : 2 sur 3");
    });
    expect(
      within(hero).getByRole("link", {
        name: "Source : calcul de Floorlight, méthode « Places ouvertes »",
      }),
    ).toHaveAttribute("href", "/sources#methode-places-ouvertes");
  });

  it("une vitre sans mouvement du jour le dit au lieu de rester vide", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/overview/movers": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
    });
    await renderAppAt("/");

    const hero = screen.getByRole("region", { name: "Voyez clair dans les marchés." });
    expect(
      await within(hero).findByText("Aucun mouvement du jour à montrer pour le moment."),
    ).toBeInTheDocument();
  });

  it("résume les marchés : un visiteur lit ce qu'il peut voir, et les cours réservés sont comptés", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const summary = await region("Résumé des marchés");
    const watchList = await within(summary).findByRole("region", { name: "À suivre" });
    // Le S&P 500 et l'or, réservés aux inscrits, ne sont ni chiffrés ni montrés vides : comptés
    expect(normalized(watchList.textContent)).not.toContain("S&P 500");
    expect(normalized(watchList.textContent)).toContain("2 cours réservés aux inscrits.");
    expect(within(watchList).getByRole("link", { name: "Pourquoi ?" })).toHaveAttribute(
      "href",
      "/sources#cours-reserves",
    );
    // Le TUNINDEX, simulé, est montré en grand d'office
    const tunindex = within(watchList).getByRole("button", { name: /TUNINDEX/ });
    expect(tunindex).toHaveAttribute("aria-pressed", "true");
    expect(normalized(tunindex.textContent)).toContain("9 090,00");
    expect(within(tunindex).getByText("en hausse de")).toBeInTheDocument();
    const chart = within(summary).getByRole("region", { name: /TUNINDEX/ });
    expect(normalized(chart.textContent)).toContain("+1,00 %");
    expect(within(chart).getByText("Simulé")).toBeInTheDocument();
    // Un visiteur n'a pas la rangée de cartes : les taux qu'il peut voir sont dans « À suivre »
    expect(
      within(summary).queryByRole("list", { name: "Devises, matières premières et taux" }),
    ).not.toBeInTheDocument();
    expect(
      within(summary).getByText(
        "Depuis la clôture de la veille, 1 indice sur 1 monte ; le plus fort mouvement : TUNINDEX, qui monte de 1,00 %.",
      ),
    ).toBeInTheDocument();
    expect(
      within(summary).getByRole("link", {
        name: "Source : calcul de Floorlight, méthode « Variations »",
      }),
    ).toHaveAttribute("href", "/sources#methode-variations");
  });

  it("un taux, choisi dans « À suivre », passe dans le grand graphique avec son écart en points", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const summary = await region("Résumé des marchés");
    const watchList = await within(summary).findByRole("region", { name: "À suivre" });
    await userEvent.click(
      within(watchList).getByRole("button", { name: /Taux à 10 ans des États-Unis/ }),
    );

    const chart = await within(summary).findByRole("region", {
      name: /Taux à 10 ans des États-Unis/,
    });
    expect(normalized(chart.textContent)).toContain("4,52 %");
    expect(normalized(chart.textContent)).toContain("+0,05 pt");
    expect(
      within(watchList).getByRole("button", { name: /Taux à 10 ans des États-Unis/ }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("classe chaque marché ; un marché réservé aux inscrits le dit et propose l'inscription", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const markets = await region("Marchés");
    const gainers = await within(markets).findByRole("region", {
      name: "Plus fortes hausses : Actions",
    });
    const row = within(gainers).getByRole("link", { name: /Amen Bank/ });
    expect(row).toHaveAttribute("href", "/markets/AB");
    expect(normalized(row.textContent)).toContain("+5,00 %");
    const losers = within(markets).getByRole("region", { name: "Plus fortes baisses : Actions" });
    expect(normalized(losers.textContent)).toContain("-10,00 %");
    expect(normalized(markets.textContent)).toContain(
      "885 autres instruments de ce marché sont réservés aux inscrits et ne sont pas classés ici.",
    );
    expect(
      within(markets).getByRole("link", {
        name: "Source : calcul de Floorlight, méthode « Plus fortes hausses et baisses »",
      }),
    ).toHaveAttribute("href", "/sources#methode-classements");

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
          input.includes("/api/v1/market/public/news?limit=6&assetClass=FOREX"),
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
    expect(normalized(indices.textContent)).not.toContain("réservés aux inscrits");
    // Connectée, elle a aussi la rangée du dinar, de l'or et des taux
    expect(
      within(summary).getByRole("list", { name: "Devises, matières premières et taux" }),
    ).toBeInTheDocument();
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

  it("montre les stratégies testées sur cinq ans, en tableau, avec leurs mesures", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const strategies = await region("Stratégies");
    const table = await within(strategies).findByRole("table", {
      name: "Stratégies de la bibliothèque et leur backtest",
    });
    // Une ligne d'en-têtes, puis une ligne par stratégie
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByRole("columnheader", { name: "Rendement" })).toBeInTheDocument();
    expect(
      within(table).getByRole("rowheader", { name: /Achat-conservation/ }),
    ).toBeInTheDocument();
    expect(normalized(table.textContent)).toContain("+4,20 %");
    expect(normalized(table.textContent)).toContain("-18,3 %");
    expect(normalized(strategies.textContent)).toContain(
      "sur Bon du Trésor américain 2035 avec 100 000 USD de départ",
    );
    expect(
      within(strategies).getByText(/« Achat-conservation » a le mieux rendu \(\+4,2 %\)/),
    ).toBeInTheDocument();
    expect(
      within(strategies).getByRole("link", {
        name: "Source : calcul de Floorlight, méthode « Stratégies de la bibliothèque »",
      }),
    ).toHaveAttribute("href", "/sources#methode-strategies");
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
    expect(within(events).getAllByRole("listitem").length).toBeLessThanOrEqual(3);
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
    // La Banque mondiale est citée avec sa licence, et son lien « source » ouvre la donnée officielle
    expect(
      within(economy).getByText(/Banque mondiale, Licence CC BY 4\.0 de la Banque mondiale/),
    ).toBeInTheDocument();
    const official = within(economy).getByRole("link", {
      name: "Source : Banque mondiale, World Development Indicators (nouvel onglet)",
    });
    expect(official).toHaveAttribute("href", "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG");
    expect(official).toHaveAttribute("target", "_blank");
    expect(official).toHaveAttribute("rel", "noopener noreferrer");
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

  it("chaque lien « source » de l'accueil mène à une méthode de la page Sources ou à une adresse officielle", async () => {
    visitorPlatform();
    await renderAppAt("/");

    // Toutes les sections chargées : la dernière à arriver est l'inflation, puis les actualités
    await within(await region("Économie")).findByRole("img", { name: /inflation médiane/ });
    await within(await region("Actualités")).findByRole("link", { name: /La BCE maintient/ });
    const sourceLinks = screen.getAllByRole("link", { name: /^Source : / });
    expect(sourceLinks.length).toBeGreaterThanOrEqual(8);
    const knownAnchors = new Set<string>([
      ...Object.values(METHOD_ANCHORS),
      sourceGroupAnchor("RSS"),
    ]);
    const officialUrls = new Set(
      [...FAKE_PUBLIC_SOURCES.map((source) => source.url), FAKE_WORLD_INFLATION.source?.url].filter(
        (url) => url !== null && url !== undefined,
      ),
    );
    for (const link of sourceLinks) {
      const href = link.getAttribute("href") ?? "";
      if (href.startsWith("/")) {
        const target = new URL(href, "http://localhost");
        expect(target.pathname).toBe("/sources");
        expect(knownAnchors.has(target.hash.slice(1))).toBe(true);
      } else {
        expect(officialUrls.has(href)).toBe(true);
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
      }
    }
  });
});
