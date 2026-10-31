import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  catalogueHandlers,
  FAKE_INSTRUMENTS,
  fakeInstrumentPage,
  marketHandlers,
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

/** Hauteur fixe d'une ligne de la liste (InstrumentList). */
const ROW_HEIGHT_PX = 76;

async function instrumentTable() {
  return screen.findByRole("table", { name: "Instruments" });
}

function rowOf(element: HTMLElement) {
  return element.closest('[role="row"]');
}

describe("Marchés (UI-06, OBJ-02, TRD-01)", () => {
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

  it("ne montre que les instruments d'une place choisie sur la carte des places (EXT-11)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets?place=EURONEXT_PARIS");
    const user = userEvent.setup();

    const place = await screen.findByLabelText("Place de cotation");
    expect(place).toHaveValue("EURONEXT_PARIS");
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
      "Variation",
      "Place de cotation",
      "Secteur",
      "Devise",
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
    expect(await screen.findByText("1 affichés sur 1")).toBeInTheDocument();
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

    const moves = within(bar).getByRole("radiogroup", {
      name: "Variation depuis la clôture de la veille",
    });
    await user.click(await within(moves).findByRole("radio", { name: "En hausse, 1 résultat" }));
    await user.click(within(bar).getByRole("button", { name: /^Ouvert maintenant/ }));

    const table = await instrumentTable();
    expect(await screen.findByText("1 instrument")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: /Coca-Cola/ })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?ouvert=1&variation=hausse");
    const last = asked.at(-1);
    expect(last?.get("isTradableNow")).toBe("true");
    expect(last?.get("dayMove")).toBe("UP");

    // « Tout effacer » retire tous les filtres d'un coup
    await user.click(within(bar).getByRole("button", { name: "Tout effacer" }));
    expect(await screen.findByText("3 instruments")).toBeInTheDocument();
    expect(router.state.location.search).toBe("");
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

    expect(await screen.findByLabelText("Secteur")).toHaveValue("INDUSTRIALS");
    expect(screen.getByLabelText("Devise")).toHaveValue("USD");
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
        askedTexts.push(url.searchParams.get("query") ?? "");
        return jsonResponse(200, fakeInstrumentPage(FAKE_INSTRUMENTS, url.searchParams));
      },
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Rechercher un instrument"), "coca");

    expect(await screen.findByText("1 instrument")).toBeInTheDocument();
    expect(askedTexts).toEqual(["", "coca"]);
  });

  it("ne dessine que les lignes visibles et demande la suite à l'approche de la fin", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers(LONG_CATALOGUE),
    });
    await renderAppAt("/markets");

    const table = await instrumentTable();
    expect(await screen.findByText("100 affichés sur 150")).toBeInTheDocument();
    // En-tête + les 8 lignes d'avance : jamais les 100 lignes reçues
    expect(within(table).getAllByRole("row").length).toBeLessThan(20);

    const [body] = within(table).getAllByRole("rowgroup");
    if (body === undefined) {
      throw new Error("Le corps de la liste est introuvable.");
    }
    Object.defineProperty(body, "clientHeight", { configurable: true, value: 10 * ROW_HEIGHT_PX });
    await act(async () => {
      body.scrollTop = 90 * ROW_HEIGHT_PX;
      fireEvent.scroll(body);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(await screen.findByText("150 affichés sur 150")).toBeInTheDocument();
    expect(within(table).getByText("Société 095")).toBeInTheDocument();
    expect(within(table).queryByText("Société 001")).not.toBeInTheDocument();
    expect(table).toHaveAttribute("aria-rowcount", "151");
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

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Service indisponible.");

    isCatalogueDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    // Sans filtre, une page vide veut dire un catalogue vide : l'écran dit qui peut le remplir
    expect(await screen.findByText("Aucun instrument actif")).toBeInTheDocument();
  });
});
