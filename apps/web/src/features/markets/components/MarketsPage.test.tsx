import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  catalogueHandlers,
  FAKE_INSTRUMENTS,
  FAKE_QUOTES,
  fakeInstrumentPage,
  fakeMarketStatus,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

const SPX: InstrumentSummary = {
  symbol: "SPX",
  name: "S&P 500",
  assetClass: "INDEX",
  marketCode: "NYSE",
  currency: "USD",
  tickSize: "0.01",
  lotSize: "1",
  isTradable: false,
  quoteProvider: "YAHOO_FINANCE",
  quoteDelayMinutes: 0,
  sector: null,
  sectorLabel: null,
  isFeatured: true,
};

/** 150 actions : la liste en reçoit 100, puis la suite à l'approche de la fin. */
const LONG_CATALOGUE: InstrumentSummary[] = Array.from({ length: 150 }, (_, index) => ({
  ...SPX,
  symbol: `S${String(index).padStart(3, "0")}`,
  name: `Société ${String(index).padStart(3, "0")}`,
  assetClass: "EQUITY",
  isTradable: true,
  sector: "INDUSTRIALS",
  sectorLabel: "Industrie",
  isFeatured: false,
}));

/** Hauteur fixe d'une ligne de la liste (InstrumentList), compacte sur écran large (EXT-226). */
const ROW_HEIGHT_PX = 36;
/** Les pages du catalogue (100 lignes), pas celles de la veille des marchés (5 lignes, EXT-226). */
function isCataloguePage(url: URL): boolean {
  return url.searchParams.get("size") === "100";
}

async function instrumentTable() {
  return screen.findByRole("table", { name: "Instruments" });
}

function rowOf(element: HTMLElement) {
  return element.closest('[role="row"]');
}

describe("Marchés (UI-06, OBJ-02, TRD-01)", () => {
  it("garde le catalogue en tête et rend l’horloge accessible à la demande", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const disclosure = await screen.findByText("Horloge des places et veille des marchés");
    expect(screen.queryByRole("region", { name: "Horloge des places" })).toBeNull();
    await userEvent.click(disclosure);
    expect(await screen.findByRole("region", { name: "Horloge des places" })).toBeVisible();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les instruments avec leur place de cotation, son état et leur secteur", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const table = await instrumentTable();
    const airbus = rowOf(await within(table).findByRole("link", { name: /Airbus/ }));
    expect(airbus).toHaveTextContent("Euronext Paris");
    expect(airbus).toHaveTextContent("Fermé");
    expect(airbus).toHaveTextContent("Industrie");
    expect(airbus).toHaveTextContent("EUR");
    const cocaCola = within(table).getByRole("link", { name: /Coca-Cola/ });
    expect(cocaCola).toHaveAttribute("href", "/markets/KO");
    expect(rowOf(cocaCola)).toHaveTextContent("En séance");
    // Une devise n'a pas de secteur : la colonne dit sa classe d'actif
    expect(rowOf(within(table).getByRole("link", { name: /Euro \/ Dollar/ }))).toHaveTextContent(
      "Paire de devises",
    );
    expect(screen.getByText("3 instruments")).toBeInTheDocument();
    expect(screen.getByText("3 affichés sur 3")).toBeInTheDocument();
  });

  it("dit l'heure de la dernière mise à jour des cours différés, en clair et exacte (EXT-68)", async () => {
    const twoMinutesAgo = new Date(Date.now() - 2 * 60_000).toISOString();
    const status = fakeMarketStatus({
      mode: "REAL_DELAYED",
      source: "REAL_DELAYED",
      realDelayed: {
        providers: [
          {
            provider: "YAHOO_FINANCE",
            name: "Yahoo Finance",
            lastSuccessAt: twoMinutesAgo,
            fallbackReason: null,
            fallbackSince: null,
            retryAt: null,
          },
        ],
      },
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(FAKE_QUOTES, status),
    });
    await renderAppAt("/markets");

    const note = await screen.findByText(/Dernière mise à jour des cours différés/);
    expect(note).toHaveTextContent("il y a 2 minutes");
    expect(note.querySelector("time")).toHaveAttribute("dateTime", twoMinutesAgo);
  });

  it("ne montre que les instruments d'une place choisie sur la carte des places (EXT-11)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets?place=EURONEXT_PARIS");
    const user = userEvent.setup();

    // La place vient de l'adresse : le bouton dit qu'un filtre est choisi, la fenêtre le montre
    await user.click(await screen.findByRole("button", { name: "Filtres (1)" }));
    expect(screen.getByLabelText("Place de cotation")).toHaveValue("EURONEXT_PARIS");
    await user.keyboard("{Escape}");
    const table = await instrumentTable();
    expect(await within(table).findByText("Airbus")).toBeInTheDocument();
    expect(within(table).queryByText("Coca-Cola")).not.toBeInTheDocument();

    // La place choisie s'affiche en pastille, qui se retire d'un clic
    const chips = screen.getByRole("list", { name: "Filtres actifs" });
    await user.click(
      within(chips).getByRole("button", { name: "Retirer le filtre : Euronext Paris" }),
    );
    expect(await within(await instrumentTable()).findByText("Coca-Cola")).toBeInTheDocument();
    expect(router.state.location.search).toBe("");
  });

  it("explique chaque colonne par une bulle du glossaire central (EXT-08)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const table = await instrumentTable();
    for (const header of [
      "Instrument",
      "Dernier cours",
      // L'unité suit le cours ; la source et son délai ont leur colonne (EXT-242)
      "Source",
      "Variation",
      "Place de cotation",
      "Secteur",
    ]) {
      expect(
        within(table).getByRole("button", { name: `C'est quoi : ${header} ?` }),
      ).toBeInTheDocument();
    }
    await userEvent.click(within(table).getByRole("button", { name: "C'est quoi : Variation ?" }));
    expect(await screen.findByText(/Écart entre le dernier cours et la clôture/)).toBeVisible();
  });

  it("filtre par classe d'actif en pilules, chacune disant son nombre d'instruments", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets");
    const user = userEvent.setup();

    const classes = await screen.findByRole("radiogroup", { name: "Classe d'actif" });
    // Les comptes arrivent avec la première page
    expect(
      await within(classes).findByRole("radio", { name: "Actions, 2 résultats" }),
    ).toBeInTheDocument();
    expect(within(classes).getByRole("radio", { name: "Toutes, 3 résultats" })).toBeChecked();
    expect(within(classes).getByRole("radio", { name: "Obligations, 0 résultat" })).toBeEnabled();

    await user.click(within(classes).getByRole("radio", { name: /^Devises/ }));

    const table = await instrumentTable();
    expect(await screen.findByText("1 affiché sur 1")).toBeInTheDocument();
    expect(within(table).getAllByRole("link")).toHaveLength(1);
    expect(table).toHaveTextContent("Euro / Dollar américain");
    expect(router.state.location.search).toBe("?classe=FOREX");
    // Les autres classes gardent leur compte : on passe de l'une à l'autre sans tout effacer
    expect(
      within(classes).getByRole("radio", { name: "Actions, 2 résultats" }),
    ).toBeInTheDocument();
  });

  it("filtre les instruments ouverts maintenant et en hausse, filtres combinés et retirés", async () => {
    const asked: URLSearchParams[] = [];
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments/page": (_init, url) => {
        asked.push(url.searchParams);
        return jsonResponse(200, fakeInstrumentPage(FAKE_INSTRUMENTS, url.searchParams));
      },
    });
    const { router } = await renderAppAt("/markets");
    const user = userEvent.setup();
    const bar = await screen.findByRole("group", { name: "Filtres des instruments" });

    // Les filtres avancés sont dans une fenêtre, qui dit combien d'instruments on va voir
    await user.click(within(bar).getByRole("button", { name: "Filtres" }));
    const dialog = screen.getByRole("dialog", { name: "Filtrer les instruments" });
    const moves = within(dialog).getByRole("radiogroup", {
      name: "Variation depuis la clôture de la veille",
    });
    await user.click(await within(moves).findByRole("radio", { name: "En hausse, 1 résultat" }));
    await user.click(within(dialog).getByRole("button", { name: /^Ouvert maintenant/ }));
    await user.click(await within(dialog).findByRole("button", { name: "Voir 1 instrument" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "Filtres (2)" })).toBeInTheDocument();

    const table = await instrumentTable();
    expect(await screen.findByText("1 instrument")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: /Coca-Cola/ })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?ouvert=1&variation=hausse");
    const last = asked.at(-1);
    expect(last?.get("isTradableNow")).toBe("true");
    expect(last?.get("dayMove")).toBe("UP");

    // « Tout effacer » retire tous les filtres d'un coup
    await user.click(screen.getByRole("button", { name: "Tout effacer" }));
    expect(await screen.findByText("3 instruments")).toBeInTheDocument();
    expect(router.state.location.search).toBe("");
  });

  it("dit en haut la part de valeurs réelles et filtre par nature de la valeur (EXT-60)", async () => {
    // Une action de la Bourse de Tunis, sans source gratuite et autorisée : simulée
    const sfbt: InstrumentSummary = {
      ...SPX,
      symbol: "SFBT",
      name: "Société frigorifique et brasserie de Tunis",
      assetClass: "EQUITY",
      marketCode: "BVMT",
      currency: "TND",
      isTradable: true,
      quoteProvider: null,
      quoteDelayMinutes: null,
      simulatedReason: "La Bourse de Tunis vend ses données de marché sous contrat.",
      isFeatured: false,
    };
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers([...FAKE_INSTRUMENTS, sfbt]),
    });
    const { router } = await renderAppAt("/markets");
    const user = userEvent.setup();

    // 3 valeurs réelles sur 4, pour tout le catalogue : la case « Valeurs réelles » (EXT-226)
    expect(await screen.findByText(/75,0\s%/)).toBeInTheDocument();
    expect(screen.getByText("Valeurs réelles")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Voir les instruments simulés" }));

    const table = await instrumentTable();
    expect(
      await within(table).findByText("Société frigorifique et brasserie de Tunis"),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(within(table).queryByText("Coca-Cola")).not.toBeInTheDocument();
    });
    expect(router.state.location.search).toBe("?nature=simulee");
    expect(
      within(screen.getByRole("list", { name: "Filtres actifs" })).getByText("Valeur simulée"),
    ).toBeInTheDocument();
    // La part reste celle du catalogue entier ; le raccourci disparaît une fois le filtre choisi
    expect(screen.getByText(/75,0\s%/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Voir les instruments simulés" }),
    ).not.toBeInTheDocument();

    // Dans la fenêtre : chaque nature dit combien d'instruments elle donnerait
    await user.click(screen.getByRole("button", { name: "Filtres (1)" }));
    const dialog = screen.getByRole("dialog", { name: "Filtrer les instruments" });
    const natures = within(dialog).getByRole("radiogroup", {
      name: "Nature de la valeur affichée",
    });
    await user.click(within(natures).getByRole("radio", { name: "Différée, 3 résultats" }));
    expect(router.state.location.search).toBe("?nature=differee");
  });

  it("« Effacer ces filtres » retire ceux de la fenêtre, garde la recherche et la classe", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets?classe=EQUITY&q=air&devise=EUR&ouvert=1");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Filtres (2)" }));
    const dialog = screen.getByRole("dialog", { name: "Filtrer les instruments" });
    await user.click(within(dialog).getByRole("button", { name: "Effacer ces filtres" }));

    expect(within(dialog).getByRole("button", { name: "Effacer ces filtres" })).toBeDisabled();
    expect(new URLSearchParams(router.state.location.search).get("devise")).toBeNull();
    expect(new URLSearchParams(router.state.location.search).get("ouvert")).toBeNull();
    expect(new URLSearchParams(router.state.location.search).get("classe")).toBe("EQUITY");
    expect(new URLSearchParams(router.state.location.search).get("q")).toBe("air");
  });

  it("lit les filtres de l'adresse partagée, sens du jour compris", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets?variation=baisse");

    const table = await instrumentTable();
    expect(await within(table).findByText("Airbus")).toBeInTheDocument();
    expect(within(table).queryByText("Coca-Cola")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Filtres actifs" })).getByText("En baisse"),
    ).toBeInTheDocument();
  });

  it("filtre par secteur et par devise, filtres combinés", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets?secteur=INDUSTRIALS&devise=USD");

    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Filtres (2)" }));
    expect(screen.getByLabelText("Secteur")).toHaveValue("INDUSTRIALS");
    expect(screen.getByLabelText("Devise de cotation")).toHaveValue("USD");
    await user.keyboard("{Escape}");
    // Airbus est industriel mais coté en euros : aucun instrument ne passe les deux filtres
    expect(await screen.findByText("Aucun instrument ne correspond")).toBeInTheDocument();
  });

  it("range les indices avec les autres instruments, marqués non négociables", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers([...FAKE_INSTRUMENTS, SPX]),
    });
    await renderAppAt("/markets?classe=INDEX");

    const row = rowOf(
      await within(await instrumentTable()).findByRole("link", { name: /S&P 500/ }),
    );
    expect(row).toHaveTextContent("Non négociable");
    expect(row).toHaveTextContent("New York Stock Exchange");
  });

  it("recherche par nom ou symbole, et explique une recherche sans résultat", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets");
    const user = userEvent.setup();
    const search = await screen.findByLabelText("Rechercher un instrument");

    await user.type(search, "airb");
    expect(await screen.findByText("1 instrument")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?q=airb");

    await user.clear(search);
    await user.type(search, "introuvable");
    expect(await screen.findByText("Aucun instrument ne correspond")).toBeInTheDocument();
  });

  it("n'envoie le texte au serveur qu'une fois la frappe terminée", async () => {
    const askedTexts: string[] = [];
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments/page": (_init, url) => {
        if (isCataloguePage(url)) {
          askedTexts.push(url.searchParams.get("query") ?? "");
        }
        return jsonResponse(200, fakeInstrumentPage(FAKE_INSTRUMENTS, url.searchParams));
      },
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Rechercher un instrument"), "coca");

    expect(await screen.findByText("1 instrument")).toBeInTheDocument();
    expect(askedTexts).toEqual(["", "coca"]);
  });

  it("trie les colonnes par le serveur, dans les deux sens, et le garde dans l'adresse (EXT-22)", async () => {
    const asked: string[] = [];
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments/page": (_init, url) => {
        if (isCataloguePage(url)) {
          asked.push(
            `${url.searchParams.get("sort") ?? ""} ${url.searchParams.get("order") ?? ""}`,
          );
        }
        return jsonResponse(200, fakeInstrumentPage(FAKE_INSTRUMENTS, url.searchParams));
      },
    });
    const { router } = await renderAppAt("/markets");
    const user = userEvent.setup();
    const table = await instrumentTable();
    const header = within(table).getByRole("columnheader", { name: /Variation/ });
    expect(header).toHaveAttribute("aria-sort", "none");

    await user.click(within(header).getByRole("button", { name: /trier par ordre décroissant/ }));
    await waitFor(() => {
      expect(header).toHaveAttribute("aria-sort", "descending");
    });
    expect(router.state.location.search).toBe("?tri=variation&ordre=desc");

    await user.click(within(header).getByRole("button", { name: /trier par ordre croissant/ }));
    await waitFor(() => {
      expect(header).toHaveAttribute("aria-sort", "ascending");
    });

    await user.click(within(header).getByRole("button", { name: /retirer le tri/ }));
    await waitFor(() => {
      expect(header).toHaveAttribute("aria-sort", "none");
    });
    expect(asked).toEqual([" ", "DAY_CHANGE DESC", "DAY_CHANGE ASC"]);
  });

  it("garde les classes d'actifs dans la barre des filtres (EXT-22)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const bar = await screen.findByRole("group", { name: "Filtres des instruments" });
    expect(within(bar).getByRole("radiogroup", { name: "Classe d'actif" })).toBeInTheDocument();
    expect(within(bar).getByLabelText("Rechercher un instrument")).toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: /Filtres/ })).toBeInTheDocument();
  });

  it("ne dessine que les lignes visibles et demande la suite à l'approche de la fin", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers(LONG_CATALOGUE),
    });
    vi.stubGlobal("innerHeight", 600);
    await renderAppAt("/markets");

    const table = await instrumentTable();
    expect(await screen.findByText("100 affichés sur 150")).toBeInTheDocument();
    // En-tête + les 8 lignes d'avance : jamais les 100 lignes reçues
    expect(within(table).getAllByRole("row").length).toBeLessThan(20);

    const [body] = within(table).getAllByRole("rowgroup");
    if (body === undefined) {
      throw new Error("Le corps de la liste est introuvable.");
    }
    // La liste défile dans son cadre (EXT-226) : son haut est passé 90 lignes au-dessus du cadre
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue({
      top: -90 * ROW_HEIGHT_PX,
    } as DOMRect);
    const frame = table.parentElement;
    if (frame === null) {
      throw new Error("Le cadre de la liste est introuvable.");
    }
    await act(async () => {
      fireEvent.scroll(frame);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(await screen.findByText("150 affichés sur 150")).toBeInTheDocument();
    expect(within(table).getByText("Société 095")).toBeInTheDocument();
    expect(within(table).queryByText("Société 001")).not.toBeInTheDocument();
    expect(table).toHaveAttribute("aria-rowcount", "151");
  });

  it("demande la suite et garde des lignes quand la page a défilé au-delà de la liste", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers(LONG_CATALOGUE),
    });
    vi.stubGlobal("innerHeight", 600);
    await renderAppAt("/markets");

    const table = await instrumentTable();
    expect(await screen.findByText("100 affichés sur 150")).toBeInTheDocument();
    const [body] = within(table).getAllByRole("rowgroup");
    if (body === undefined) {
      throw new Error("Le corps de la liste est introuvable.");
    }
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue({
      top: -500 * ROW_HEIGHT_PX,
    } as DOMRect);
    await act(async () => {
      fireEvent.scroll(window);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(await screen.findByText("150 affichés sur 150")).toBeInTheDocument();
    expect(await within(table).findByText("Société 149")).toBeInTheDocument();
  });

  it("range les actualités et l'économie dans des onglets, ouverts par l'adresse", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#economie");
    const user = userEvent.setup();

    expect(await screen.findByRole("tab", { name: "Économie" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      await screen.findByRole("region", { name: "Calendrier économique" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Instruments" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Instruments" }));

    expect(await instrumentTable()).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Calendrier économique" })).not.toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isCatalogueDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments/page": (_init, url) =>
        isCatalogueDown
          ? jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Service indisponible." })
          : jsonResponse(200, fakeInstrumentPage([], url.searchParams)),
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    // Le service est arrêté : la veille des marchés le dit aussi (EXT-226) ; l'alerte lue est celle
    // du catalogue
    const catalogue = await screen.findByRole("region", { name: "Instruments" });
    const alert = await within(catalogue).findByRole("alert");
    expect(alert).toHaveTextContent("Service indisponible.");

    isCatalogueDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    // Sans filtre, une page vide veut dire un catalogue vide : l'écran dit qui peut le remplir
    expect(await screen.findByText("Aucun instrument actif")).toBeInTheDocument();
  });
});
