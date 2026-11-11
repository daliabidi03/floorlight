import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { catalogueQueryOf } from "@/features/markets/utils/catalogue-query";
import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { homeHandlers, overviewHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

// Le portail sous l'ouverture est un fichier JavaScript à part : chargé d'avance pour les tests
import "./HomeMarkets";

const SUMMARY = "Le marché, maintenant.";
const MOVERS = "Ce qui bouge.";
const STRATEGIES = "Cinq ans pour juger une idée.";
const ECONOMY = "Ce que regardent les banques centrales.";
const NEWS = "Les titres du jour.";

function visitorPlatform(overrides = {}) {
  return stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...overviewHandlers(overrides) });
}

function region(name: string | RegExp) {
  return screen.findByRole("region", { name });
}

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("page d'accueil, la salle de marché du monde (ADR-033)", () => {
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
    // Les instruments des places ouvertes : New York (345) et le Forex (44) ; Paris est fermée
    await waitFor(() => {
      expect(normalized(hero.textContent)).toMatch(/389\s*instruments cotés en ce moment/);
    });
    expect(normalized(hero.textContent)).toContain("sur 1 082");
    expect(normalized(hero.textContent)).toMatch(/Places ouvertes : 2.* sur 3/);
    expect(within(hero).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(within(hero).getByText("0 €, sans carte bancaire")).toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: "Voir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
    // L'avertissement a quitté le haut de l'accueil pour le pied de page (NFR-10, ADR-033 D8)
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText(/aucun conseil en investissement/)).toBeInTheDocument();
  });

  it("chaque chiffre du premier écran montre ses sources officielles, jamais une page du site", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const trigger = await screen.findByRole("button", {
      name: /^389 instruments cotés en ce moment : voir la source$/,
    });
    await userEvent.hover(trigger);

    const dialog = await screen.findByRole("dialog");
    const link = within(dialog).getByRole("link", {
      name: "Source : New York Stock Exchange (nouvel onglet)",
    });
    expect(link).toHaveAttribute("href", "https://www.nyse.com/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(within(dialog).getAllByText("Donnée du 28/10/2026").length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/^Site relu le/).length).toBeGreaterThan(0);
  });

  it("un nombre d'instruments s'explique au clic sur « ? », jamais au survol (EXT-20)", async () => {
    visitorPlatform();
    await renderAppAt("/");

    await userEvent.hover(await screen.findByText("956"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(
      await screen.findByRole("button", { name: "D'où vient ce chiffre : 956 Actions ?" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/Floorlight compte les instruments actifs/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Donnée du 30/10/2026")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: /^Source : New York Stock Exchange/ }),
    ).toHaveAttribute("href", "https://www.nyse.com/");
  });

  it("résume les marchés : un visiteur lit ce qu'il peut voir, et les cours réservés sont comptés", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const summary = await region(SUMMARY);
    const watchList = await within(summary).findByRole("region", { name: "À suivre" });
    // Le S&P 500 et l'or, réservés aux inscrits, ne sont ni chiffrés ni montrés vides : comptés
    expect(normalized(watchList.textContent)).not.toContain("S&P 500");
    expect(normalized(watchList.textContent)).toContain("2 cours réservés aux inscrits.");
    expect(within(watchList).getByRole("link", { name: "Pourquoi ?" })).toHaveAttribute(
      "href",
      "/sources#cours-reserves",
    );
    // Le TUNINDEX, simulé, est montré en grand d'office
    const tunindex = within(watchList).getByRole("button", {
      name: /^(?!.*voir la source).*TUNINDEX/,
    });
    expect(tunindex).toHaveAttribute("aria-pressed", "true");
    const value = within(watchList).getByRole("button", { name: /TUNINDEX : voir la source$/ });
    expect(normalized(value.textContent)).toContain("9 090,00");
    expect(within(value).getByText("en hausse de")).toBeInTheDocument();
    const chart = within(summary).getByRole("region", { name: /TUNINDEX/ });
    expect(normalized(chart.textContent)).toContain("+1,00 %");
    expect(within(chart).getByText("Simulé")).toBeInTheDocument();
    // Un visiteur n'a pas la rangée de cartes : les taux qu'il peut voir sont dans « À suivre »
    expect(
      within(summary).queryByRole("list", { name: "Devises, matières premières et taux" }),
    ).not.toBeInTheDocument();
    // Un cours simulé le dit dans sa fiche : aucune source officielle ne le publie
    await userEvent.hover(value);
    expect(within(await screen.findByRole("dialog")).getByText("Simulé")).toBeInTheDocument();
  });

  it("un taux, choisi dans « À suivre », passe dans le grand graphique avec son écart en points", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const summary = await region(SUMMARY);
    const watchList = await within(summary).findByRole("region", { name: "À suivre" });
    await userEvent.click(
      within(watchList).getByRole("button", {
        name: /^(?!.*voir la source).*Taux à 10 ans des États-Unis/,
      }),
    );

    const chart = await within(summary).findByRole("region", {
      name: /Taux à 10 ans des États-Unis/,
    });
    expect(normalized(chart.textContent)).toContain("4,52 %");
    expect(normalized(chart.textContent)).toContain("+0,05 pt");
    expect(
      within(watchList).getByRole("button", {
        name: /^(?!.*voir la source).*Taux à 10 ans des États-Unis/,
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("classe chaque marché ; un marché réservé aux inscrits le dit et propose l'inscription", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const markets = await region(MOVERS);
    const gainers = await within(markets).findByRole("region", {
      name: "Plus fortes hausses : Actions",
    });
    const amenBank = within(gainers).getByRole("link", { name: /Amen Bank/ });
    expect(amenBank).toHaveAttribute("href", "/markets/AB");
    // Sa petite image, servie par Floorlight (EXT-65)
    expect(amenBank.querySelector("img")).toHaveAttribute("src", "/api/v1/market/public/logos/AB");
    expect(normalized(gainers.textContent)).toContain("+5,00 %");
    const losers = within(markets).getByRole("region", { name: "Plus fortes baisses : Actions" });
    expect(normalized(losers.textContent)).toContain("-10,00 %");
    expect(normalized(markets.textContent)).toContain(
      "885 autres instruments de ce marché sont réservés aux inscrits et ne sont pas classés ici.",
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

  it("montre le grand titre du jour et les suivants, avec leur fiche, et les filtre par classe d'actifs", async () => {
    const fetchSpy = visitorPlatform();
    await renderAppAt("/");

    const news = await region(NEWS);
    const title = await within(news).findByRole("link", {
      name: /La BCE maintient ses taux directeurs/,
    });
    expect(title).toHaveAttribute("href", "https://www.ecb.europa.eu/press/pr/1");
    expect(title).toHaveAttribute("target", "_blank");
    expect(within(news).getByRole("link", { name: "EURUSD" })).toHaveAttribute(
      "href",
      "/markets/EURUSD",
    );

    await userEvent.hover(
      within(news).getAllByRole("button", { name: /voir la source$/ })[0] as Element,
    );
    const card = await screen.findByRole("dialog");
    expect(within(card).getByRole("link", { name: /^Source : / })).toHaveAttribute(
      "href",
      "https://www.ecb.europa.eu/press/pr/1",
    );

    await userEvent.click(within(news).getByRole("radio", { name: "Devises" }));
    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(([input]) =>
          input.includes("/api/v1/market/public/news?limit=7&assetClass=FOREX"),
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

    const summary = await region(SUMMARY);
    const indices = await within(summary).findByRole("region", { name: "Indices majeurs" });
    const spx = await within(indices).findByRole("button", {
      name: /^(?!.*voir la source).*S&P 500/,
    });
    expect(spx).toBeEnabled();
    const value = within(indices).getByRole("button", { name: /S&P 500 : voir la source$/ });
    expect(within(value).getByText("en baisse de")).toBeInTheDocument();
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

    const summary = await region(SUMMARY);
    expect(
      await within(summary).findByText("Le résumé des marchés n'a pas pu être lu."),
    ).toBeInTheDocument();
    expect(within(summary).getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
    expect(await region(NEWS)).toBeInTheDocument();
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

    const markets = await region(MOVERS);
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

    const strategies = await region(STRATEGIES);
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
    expect(normalized(strategies.textContent)).toContain("sur Bon du Trésor américain 2035");
    expect(normalized(strategies.textContent)).toContain("100 000 USD au départ");
    expect(within(strategies).getByText(/« Achat-conservation »/)).toBeInTheDocument();
    expect(normalized(strategies.textContent)).toContain("+4,20 %");

    await userEvent.hover(
      within(strategies).getAllByRole("button", {
        name: /Achat-conservation : voir la source$/,
      })[0] as Element,
    );
    expect(
      within(await screen.findByRole("dialog")).getByText(/Chaque stratégie est testée/),
    ).toBeInTheDocument();
  });

  it("dit que la vitrine des stratégies se calcule encore, sans erreur", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/overview/strategies": () =>
        jsonResponse(404, { status: 404, code: "SHOWCASE_NOT_READY", detail: "En cours" }),
    });
    await renderAppAt("/");

    const strategies = await region(STRATEGIES);
    expect(
      await within(strategies).findByText(/se calculent quelques minutes après le démarrage/),
    ).toBeInTheDocument();
    expect(within(strategies).queryByRole("button", { name: /Réessayer/ })).not.toBeInTheDocument();
  });

  it("le calendrier de l'accueil est court : les prochaines publications et un lien vers tout", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const calendar = await within(await region(ECONOMY)).findByRole("region", {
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

    const economy = await region(ECONOMY);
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
    // La Banque mondiale est citée avec sa licence, et sa fiche ouvre la donnée officielle
    expect(
      within(economy).getByText(/Banque mondiale, Licence CC BY 4\.0 de la Banque mondiale/),
    ).toBeInTheDocument();
    await userEvent.hover(
      within(economy).getByRole("button", { name: /inflation médiane.*voir la source$/ }),
    );
    const official = await within(await screen.findByRole("dialog")).findByRole("link", {
      name: "Source : Banque mondiale, World Development Indicators (nouvel onglet)",
    });
    expect(official).toHaveAttribute("href", "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG");
    expect(official).toHaveAttribute("target", "_blank");
    expect(official).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("aucun lien « source » de l'accueil ne mène à une page de Floorlight", async () => {
    visitorPlatform();
    await renderAppAt("/");

    await within(await region(ECONOMY)).findByRole("img", { name: /inflation médiane/ });
    await within(await region(NEWS)).findByRole("link", { name: /La BCE maintient/ });
    expect(screen.queryAllByRole("link", { name: /^Source : / })).toEqual([]);
    expect(screen.getAllByRole("button", { name: /voir la source$/ }).length).toBeGreaterThan(8);
  });
});
