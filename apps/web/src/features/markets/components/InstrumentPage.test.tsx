import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  fakeEquityProfile,
  fakeInstrumentDetail,
  fakeMarket,
  marketHandlers,
} from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
/** L'inventaire de `docs/inventaires/fiche-instrument.md`, onglet par onglet. */
const TABS_AND_CARDS: [string, RegExp[]][] = [
  ["Aperçu", [/^Cotation/, /^Caractéristiques/, /^Horaires/]],
  ["Graphique", [/^Cours : /]],
  ["Technique", [/^Lecture des indicateurs/]],
  ["Fondamentaux", [/Analyse fondamentale/]],
  ["Actualités et sentiment", [/^Actualités/]],
  ["Données et provenance", [/^Historique/, /^Prix de départ/]],
  ["Liens officiels", [/Liens officiels/]],
];

const TREASURY_2035 = fakeInstrumentDetail({
  symbol: "UST-2035",
  name: "Trésor US 4,25 % 2035",
  assetClass: "BOND",
  marketCode: "BONDS_US",
  currency: "USD",
  tickSize: "0.001",
  description: "Obligation d'État.",
  market: fakeMarket({ code: "BONDS_US", name: "Bons du Trésor américain (de gré à gré)" }),
  currencyPair: null,
  bond: {
    issuer: "Trésor des États-Unis",
    couponRate: "0.0425",
    maturityDate: "2035-11-15",
    couponFrequency: 2,
    faceValue: "100",
    creditSpreadBps: 0,
    isRepresentativeIssue: true,
  },
});

describe("Fiche actif (TRD-01, UI-07)", () => {
  it("garde la provenance visible et charge les aperçus à l’ouverture du volet", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets/EURUSD");

    expect(await screen.findByRole("region", { name: "Données et provenance" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Technique" })).toBeNull();
    await userEvent.click(screen.getByText("Aperçus des analyses de l’instrument"));
    expect(await screen.findByRole("region", { name: "Technique" })).toBeVisible();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente une obligation : émetteur, coupon, échéance, émission type", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([TREASURY_2035]) });
    await renderAppAt("/markets/UST-2035");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Trésor US 4,25 % 2035/ }),
    ).toBeInTheDocument();
    await userEvent.click(await screen.findByText("Caractéristiques de l’instrument"));
    expect(screen.getByText("Trésor des États-Unis")).toBeInTheDocument();
    // Les caractéristiques, pas l’analyse fondamentale, qui reprend aussi le coupon.
    const terms = screen.getByRole("region", { name: "Caractéristiques" });
    expect(
      within(terms).getByText("Coupon annuel").closest("div")?.querySelector("dd"),
    ).toHaveTextContent(/^4,25\s%$/);
    expect(
      within(terms).getByText("Échéance").closest("div")?.querySelector("dd"),
    ).toHaveTextContent("15/11/2035");
    expect(screen.getByText(/Émission type/)).toBeInTheDocument();
  });

  it("sans cotation encore publiée, le dit en une phrase courte (15 mots au plus)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([TREASURY_2035]),
      "GET /api/v1/quotes": () => jsonResponse(200, []),
    });
    await renderAppAt("/markets/UST-2035");

    const message = await screen.findByText(/^Pas encore de cotation/);
    const words = message.textContent.split(/\s+/).filter((word) => /\p{L}/u.test(word));
    expect(words.length).toBeLessThanOrEqual(15);
  });

  it("présente une action : secteur commun, activité, indices, ISIN, LEI et leurs sources", async () => {
    const lvmh = fakeInstrumentDetail({
      symbol: "MC",
      name: "LVMH",
      assetClass: "EQUITY",
      marketCode: "EURONEXT_PARIS",
      currency: "EUR",
      tickSize: "0.1",
      currencyPair: null,
      equity: fakeEquityProfile({
        sector: "CONSUMER_DISCRETIONARY",
        sectorLabel: "Consommation discrétionnaire",
        sectorSource: "GICS : Consumer Discretionary",
        activity: "Luxe",
        isin: "FR0000121014",
        lei: "IOG4E947OATN0KJYSD45",
        indexLists: [
          {
            code: "CAC40",
            name: "CAC 40",
            sourceUrl: "https://fr.wikipedia.org/wiki/CAC_40",
          },
          {
            code: "SX5E",
            name: "Euro Stoxx 50",
            sourceUrl: "https://en.wikipedia.org/wiki/EURO_STOXX_50",
          },
        ],
      }),
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([lvmh]) });
    await renderAppAt("/markets/MC");

    await userEvent.click(await screen.findByText("Caractéristiques de l’instrument"));
    const terms = await screen.findByRole("region", { name: "Caractéristiques" });
    const valueOf = (label: string) =>
      within(terms).getByText(label).closest("div")?.querySelector("dd");
    expect(valueOf("Secteur")).toHaveTextContent("Consommation discrétionnaire");
    expect(valueOf("Activité")).toHaveTextContent("Luxe");
    expect(valueOf("Indices")).toHaveTextContent("CAC 40, Euro Stoxx 50");
    expect(valueOf("Code ISIN")).toHaveTextContent("FR0000121014");
    expect(valueOf("LEI")).toHaveTextContent("IOG4E947OATN0KJYSD45");
    expect(terms).toHaveTextContent("d'après : GICS : Consumer Discretionary");
    expect(within(terms).getByRole("link", { name: "CAC 40" })).toHaveAttribute(
      "href",
      "https://fr.wikipedia.org/wiki/CAC_40",
    );
    expect(within(terms).getByRole("link", { name: "Wikidata" })).toHaveAttribute(
      "href",
      "https://www.wikidata.org/",
    );
  });

  it("n'affiche ni indice ni identifiant absents de la fiche d'une action", async () => {
    const coca = fakeInstrumentDetail({
      symbol: "KO",
      name: "Coca-Cola",
      assetClass: "EQUITY",
      marketCode: "NYSE",
      currency: "USD",
      tickSize: "0.01",
      currencyPair: null,
      equity: fakeEquityProfile(),
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([coca]) });
    await renderAppAt("/markets/KO");

    await userEvent.click(await screen.findByText("Caractéristiques de l’instrument"));
    const terms = await screen.findByRole("region", { name: "Caractéristiques" });
    expect(within(terms).getByText("Secteur")).toBeInTheDocument();
    for (const absent of ["Activité", "Indices", "Code ISIN", "LEI"]) {
      expect(within(terms).queryByText(absent)).not.toBeInTheDocument();
    }
    expect(within(terms).queryByRole("link", { name: "Wikidata" })).not.toBeInTheDocument();
  });

  it("ne répète pas le secteur dans l'activité, et garde le prix de départ hors de la fiche (EXT-242)", async () => {
    const apple = fakeInstrumentDetail({
      symbol: "AAPL",
      assetClass: "EQUITY",
      marketCode: "NASDAQ",
      currency: "USD",
      tickSize: "0.01",
      currencyPair: null,
      equity: fakeEquityProfile({
        sectorLabel: "Technologies de l'information",
        activity: "technologies de l'information",
      }),
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([apple]) });
    await renderAppAt("/markets/AAPL");

    await userEvent.click(await screen.findByText("Caractéristiques de l’instrument"));
    const terms = await screen.findByRole("region", { name: "Caractéristiques" });
    expect(within(terms).getByText("Secteur")).toBeInTheDocument();
    expect(within(terms).queryByText("Activité")).not.toBeInTheDocument();
    expect(within(terms).queryByText("Prix de départ")).not.toBeInTheDocument();
  });

  it("explique chaque caractéristique par une bulle du glossaire central (EXT-08)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([TREASURY_2035]) });
    await renderAppAt("/markets/UST-2035");

    await userEvent.click(await screen.findByText("Caractéristiques de l’instrument"));
    const terms = await screen.findByRole("region", { name: "Caractéristiques" });
    const labels = within(terms).getAllByRole("term");
    expect(labels.length).toBeGreaterThanOrEqual(6);
    for (const label of labels) {
      expect(within(label).getByRole("button", { name: /^C'est quoi : .+ \?$/ })).toBeVisible();
    }
    expect(screen.getByRole("button", { name: "C'est quoi : Obligation ?" })).toBeVisible();
  });

  it("donne les horaires de séance en heure locale et le prochain changement dans le fuseau de l'utilisateur", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([TREASURY_2035]) });
    await renderAppAt("/markets/UST-2035");

    await userEvent.click(await screen.findByText("Horaires de la place"));
    const sessions = await screen.findByRole("list", { name: "Séances de la semaine" });
    expect(sessions).toHaveTextContent("lundi 09:30 → lundi 16:00");
    expect(sessions).toHaveTextContent("pré-ouverture 180 min avant");
    // Clôture à 20:00 UTC = 21:00 à Tunis (fuseau des préférences de test).
    expect(screen.getByText("27/10/2026 21:00")).toBeInTheDocument();
  });

  it("annonce les jours fériés et séances écourtées dans l'heure de la place et la sienne", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([TREASURY_2035]) });
    await renderAppAt("/markets/UST-2035");

    await userEvent.click(await screen.findByText("Horaires de la place"));
    const days = await screen.findByRole("list", { name: "Jours fériés et séances écourtées" });
    expect(days).toHaveTextContent("jeudi 26/11/2026 : fermé toute la journée");
    // 18:00 UTC = 13:00 à New York (UTC-5) = 19:00 à Tunis (UTC+1)
    expect(days).toHaveTextContent(
      "vendredi 27/11/2026 : clôture à 13:00 heure de la place (19:00 chez vous)",
    );
    expect(screen.getByText(/Source : exchange_calendars 4\.13\.2/)).toHaveTextContent(
      "calendrier connu jusqu'au 31/12/2027",
    );
    expect(screen.getByRole("button", { name: "C'est quoi : Jours fériés ?" })).toBeVisible();
  });

  it("montre la pause de midi de Tokyo et signale une simplification des horaires", async () => {
    const toyota = fakeInstrumentDetail({
      symbol: "7203",
      name: "Toyota Motor",
      assetClass: "EQUITY",
      marketCode: "TSE",
      currency: "JPY",
      tickSize: "1",
      currencyPair: null,
      equity: fakeEquityProfile({
        sector: "CONSUMER_DISCRETIONARY",
        sectorLabel: "Consommation discrétionnaire",
        activity: "Automobile",
      }),
      market: fakeMarket({
        code: "TSE",
        name: "Bourse de Tokyo",
        timezone: "Asia/Tokyo",
        sessions: [
          { opens: "MON 12:30", closes: "MON 15:30", preOpenMinutes: 25 },
          { opens: "MON 09:00", closes: "MON 11:30", preOpenMinutes: 60 },
        ],
        upcomingCalendarDays: [],
        scheduleNote: "Horaires simplifiés pour l'exemple.",
      }),
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([toyota]) });
    await renderAppAt("/markets/7203");

    await userEvent.click(await screen.findByText("Horaires de la place"));
    const sessions = await screen.findByRole("list", { name: "Séances de la semaine" });
    // Le matin avant l'après-midi, même si le serveur les envoie dans l'autre ordre
    expect(sessions.textContent).toMatch(/lundi 09:00 → lundi 11:30.*lundi 12:30 → lundi 15:30/);
    expect(screen.getByRole("button", { name: "C'est quoi : Pause de midi ?" })).toBeVisible();
    expect(screen.getByText("Horaires simplifiés pour l'exemple.")).toBeInTheDocument();
    expect(screen.getByText("Aucun : la place suit ses horaires habituels.")).toBeInTheDocument();
  });

  it("dit qu'un indice se suit sans se négocier, et d'où vient son prix de départ", async () => {
    const tunindex = fakeInstrumentDetail({
      symbol: "TUNINDEX",
      name: "TUNINDEX",
      assetClass: "INDEX",
      marketCode: "BVMT",
      currency: "TND",
      tickSize: "0.01",
      isTradable: false,
      currencyPair: null,
      description: "Indice : la valeur moyenne d'un panier d'actions.",
      market: fakeMarket({
        code: "BVMT",
        name: "Bourse de Tunis (BVMT)",
        timezone: "Africa/Tunis",
      }),
      referencePrice: {
        value: "18703.05",
        asOf: "2026-10-02",
        source: "Clôture du 02/10/2026 (Tunisie Valeurs, citée par AllAfrica le 03/10/2026)",
      },
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([tunindex]) });
    await renderAppAt("/markets/TUNINDEX");

    expect(await screen.findByText("Non négociable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "C'est quoi : Non négociable ?" })).toBeVisible();
    await userEvent.click(await screen.findByText("Caractéristiques de l’instrument"));
    expect(screen.getByText("Négociable").closest("div")?.querySelector("dd")).toHaveTextContent(
      "Non : point de comparaison",
    );
    // Le prix de départ, un détail du moteur, est dans « Données et provenance » (EXT-242)
    await userEvent.setup().click(screen.getByRole("tab", { name: "Données et provenance" }));
    expect(
      await screen.findByText(/au 02\/10\/2026\. Source : Clôture du 02\/10\/2026/),
      // Un indice se compte en points, pas dans la devise de sa place (EXT-242, V-34)
    ).toHaveTextContent(/18\s703,05 pts/);
  });

  it("rien de l'ancienne fiche ne disparaît : chaque carte vit dans son onglet (EXT-23)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets/EURUSD");
    const user = userEvent.setup();

    for (const [tab, headings] of TABS_AND_CARDS) {
      await user.click(await screen.findByRole("tab", { name: tab }));
      if (tab === "Aperçu") {
        await user.click(screen.getByText("Caractéristiques de l’instrument"));
        await user.click(screen.getByText("Horaires de la place"));
      }
      for (const heading of headings) {
        expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
      }
    }
  });

  it("garde l'onglet dans l'adresse, et l'ouvre au rechargement (EXT-23)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets/EURUSD?onglet=liens");

    expect(await screen.findByRole("tab", { name: "Liens officiels" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await userEvent.setup().click(screen.getByRole("tab", { name: "Graphique" }));

    expect(router.state.location.search).toBe("?onglet=graphique");
  });

  it("ne charge le contenu d'un onglet qu'au clic (EXT-23)", async () => {
    const fetchSpy = stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets/EURUSD");
    await screen.findByRole("tab", { name: "Aperçu" });

    // L'Aperçu lit désormais le graphique et les aperçus des onglets (EXT-230) ; le fil
    // d'actualités, lui, n'est lu qu'à l'ouverture de son onglet
    const asked = () => fetchSpy.mock.calls.map(([input]) => input);
    expect(asked().some((url) => url.includes("/market/news"))).toBe(false);

    await userEvent.setup().click(screen.getByRole("tab", { name: "Actualités et sentiment" }));

    await waitFor(() => {
      expect(asked().some((url) => url.includes("/market/news"))).toBe(true);
    });
  });

  it("n'ouvre pas la prédiction à un compte sans IA, même par l'adresse (EXT-23)", async () => {
    const noAi = fakeAccount({
      roles: ["TRADER"],
      permissions: TRADER_PERMISSIONS.filter((permission) => permission !== "ai:use"),
    });
    stubPlatform({ ...sessionHandlers(noAi), ...marketHandlers() });
    await renderAppAt("/markets/EURUSD?onglet=prediction");

    expect(await screen.findByRole("tab", { name: "Aperçu" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByRole("tab", { name: "Prédiction IA" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Actualités" })).toBeInTheDocument();
  });

  it("explique qu'un symbole inconnu n'existe pas, avec un lien vers les marchés", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments/ZZZ": () =>
        jsonResponse(404, {
          status: 404,
          code: "INSTRUMENT_NOT_FOUND",
          detail: "Aucun instrument ne porte le symbole ZZZ.",
        }),
    });
    await renderAppAt("/markets/ZZZ");

    expect(await screen.findByText("Instrument introuvable")).toBeInTheDocument();
    expect(screen.getByText(/Aucun instrument ne porte le symbole ZZZ/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });
});
