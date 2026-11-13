import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  fakeEquityProfile,
  fakeInstrumentDetail,
  fakeMarket,
  fakeNews,
  fakeNewsArticle,
  marketHandlers,
} from "@/test/fake-market";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const NEWS_ROUTE = "GET /api/v1/market/news";
const COCA_COLA = fakeInstrumentDetail({
  symbol: "KO",
  name: "Coca-Cola",
  assetClass: "EQUITY",
  marketCode: "NYSE",
  currency: "USD",
  market: fakeMarket({ code: "NYSE", name: "New York Stock Exchange" }),
  equity: fakeEquityProfile({ sector: "CONSUMER_STAPLES", sectorLabel: "Consommation de base" }),
  currencyPair: null,
});

/** Les titres de toutes les journées du fil, du plus récent au plus ancien. */
async function headlines(container: HTMLElement, title: string) {
  const days = await within(container).findAllByRole("list", {
    name: new RegExp(`^${title}, `),
  });
  return days.flatMap((day) => within(day).getAllByRole("listitem"));
}

describe("Fil d'actualités (UI-06, OBJ-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne sur la page Marchés les derniers titres, leur éditeur et leur date", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#actualites");

    const card = await screen.findByRole("region", { name: "Actualités financières" });
    const items = await headlines(card, "Actualités financières");
    expect(items).toHaveLength(4);
    const link = within(card).getByRole("link", { name: /We have the momentum/ });
    expect(link).toHaveAttribute(
      "href",
      "https://finance.yahoo.com/video/coca-cola-ceo-we-have-the-momentum",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    // Titre en anglais : déclaré comme tel pour la synthèse vocale (WCAG 3.1.2)
    expect(link).toHaveAttribute("lang", "en");
    expect(link).toHaveAccessibleName(/\(nouvel onglet\)$/);
    // 21:04 UTC = 22:04 à Tunis (fuseau des préférences de test) ; thème et langue du titre
    expect(items[0]).toHaveTextContent(
      "Yahoo Finance · 27/10/2026 22:04 · Entreprises · en anglais",
    );
    // Le titre mène à la fiche de l'instrument qu'il cite
    expect(within(card).getAllByRole("link", { name: "KO" })[0]).toHaveAttribute(
      "href",
      "/markets/KO",
    );
    expect(card).toHaveTextContent("n'en garde pas le texte");
    expect(card).toHaveTextContent("dernière lecture le 28/10/2026 04:00");
  });

  it("filtre le fil par langue et par source, et explique un filtre sans résultat", async () => {
    const user = userEvent.setup();
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets#actualites");
    const card = await screen.findByRole("region", { name: "Actualités financières" });
    await headlines(card, "Actualités financières");

    // Source, langue, classe et instruments sont dans la fenêtre « Filtres » (B3, ADR-022 D14)
    await user.click(within(card).getByRole("button", { name: "Filtres" }));
    const dialog = screen.getByRole("dialog", { name: "Filtrer les actualités" });
    await user.selectOptions(await within(dialog).findByLabelText("Langue"), "fr");
    expect(await within(dialog).findByRole("button", { name: "Voir 1 titre" })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Voir 1 titre" }));

    const french = await within(card).findByRole("link", { name: /TUNINDEX gagne 0,4 %/ });
    expect(french).toHaveAttribute("lang", "fr");
    expect(await headlines(card, "Actualités financières")).toHaveLength(1);
    expect(french.closest("li")).toHaveTextContent(
      "AllAfrica · 27/10/2026 11:00 · Tunisie · en français",
    );
    expect(within(card).getByRole("button", { name: "Filtres (1)" })).toBeInTheDocument();
    expect(within(card).getByRole("list", { name: "Filtres actifs du fil" })).toHaveTextContent(
      "En français",
    );

    await user.click(within(card).getByRole("button", { name: "Filtres (1)" }));
    await user.selectOptions(
      within(screen.getByRole("dialog", { name: "Filtrer les actualités" })).getByLabelText(
        "Source",
      ),
      "ECB_RSS",
    );
    expect(
      await within(card).findByText("Aucune actualité ne correspond à ces filtres"),
    ).toBeInTheDocument();
  });

  it("choisit plusieurs instruments par leur nom, au clavier, et les retire en pastille", async () => {
    const asked: URLSearchParams[] = [];
    const user = userEvent.setup();
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: (_init, url) => {
        asked.push(url.searchParams);
        return jsonResponse(200, fakeNews(url.searchParams));
      },
    });
    await renderAppAt("/markets#actualites");
    const card = await screen.findByRole("region", { name: "Actualités financières" });
    await headlines(card, "Actualités financières");

    await user.click(within(card).getByRole("button", { name: "Filtres" }));
    const dialog = screen.getByRole("dialog", { name: "Filtrer les actualités" });
    const input = within(dialog).getByRole("combobox", { name: "Instruments" });
    // Quelques lettres, sans accents ni majuscules ; Entrée choisit la proposition active
    await user.type(input, "coca");
    expect(within(dialog).getByRole("option", { name: "Coca-Cola (KO)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.keyboard("{Enter}");
    await user.type(input, "airb");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(within(dialog).getByRole("list", { name: "Instruments : choisis" })).toHaveTextContent(
      /Coca-Cola \(KO\).*Airbus \(AIR\)/,
    );
    await waitFor(() => {
      expect(asked.at(-1)?.getAll("symbol")).toEqual(["KO", "AIR"]);
    });
    // Retour arrière sur un champ vide retire le dernier instrument choisi
    await user.keyboard("{Backspace}");
    await waitFor(() => {
      expect(asked.at(-1)?.getAll("symbol")).toEqual(["KO"]);
    });
    await user.keyboard("{Escape}");
    await user.keyboard("{Escape}");

    const chips = within(card).getByRole("list", { name: "Filtres actifs du fil" });
    await user.click(
      within(chips).getByRole("button", { name: "Retirer le filtre : Coca-Cola (KO)" }),
    );
    await waitFor(() => {
      expect(asked.at(-1)?.getAll("symbol")).toEqual([]);
    });
  });

  it("ne garde sur la fiche d'un instrument que ses actualités", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([COCA_COLA]) });
    await renderAppAt("/markets/KO?onglet=actualites");

    const card = await screen.findByRole("region", { name: "Actualités : Coca-Cola" });
    expect(await headlines(card, "Actualités : Coca-Cola")).toHaveLength(1);
    expect(await readHint(userEvent.setup(), card, "Actualités : Coca-Cola")).toBe(
      "Titres de Yahoo Finance sur la société, et ceux des autres éditeurs qui la citent.",
    );
  });

  it("cherche dans les titres une fois la frappe finie, et sur une période", async () => {
    const asked: URLSearchParams[] = [];
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: (_init, url) => {
        asked.push(url.searchParams);
        return jsonResponse(200, fakeNews(url.searchParams));
      },
    });
    await renderAppAt("/markets#actualites");
    const user = userEvent.setup();
    const card = await screen.findByRole("region", { name: "Actualités financières" });
    await headlines(card, "Actualités financières");

    await user.type(within(card).getByLabelText("Chercher dans les titres"), "lending");

    await waitFor(async () => {
      expect(await headlines(card, "Actualités financières")).toHaveLength(1);
    });
    expect(within(card).getByRole("link", { name: /euro area bank lending survey/ })).toBeVisible();
    // Une seule requête pour le mot entier, pas une par lettre
    expect(asked.map((params) => params.get("title"))).toEqual([null, "lending"]);

    await user.click(within(card).getByRole("radio", { name: "7 derniers jours" }));
    await waitFor(() => {
      expect(asked.at(-1)?.get("period")).toBe("WEEK");
    });
    expect(asked.at(-1)?.get("title")).toBe("lending");
  });

  it("propose plus de titres quand le fil en a d'autres", async () => {
    const limits: (string | null)[] = [];
    const many = Array.from({ length: 30 }, (_, index) => ({
      ...fakeNewsArticle(),
      title: `Titre ${String(index)}`,
      link: `https://example.org/${String(index)}`,
    }));
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: (_init, url) => {
        limits.push(url.searchParams.get("limit"));
        const limit = Number(url.searchParams.get("limit"));
        return jsonResponse(200, {
          ...fakeNews(new URLSearchParams()),
          articles: many.slice(0, limit),
        });
      },
    });
    await renderAppAt("/markets#actualites");
    const user = userEvent.setup();
    const card = await screen.findByRole("region", { name: "Actualités financières" });
    expect(await headlines(card, "Actualités financières")).toHaveLength(12);

    await user.click(within(card).getByRole("button", { name: "Voir plus de titres" }));

    await waitFor(async () => {
      expect(await headlines(card, "Actualités financières")).toHaveLength(24);
    });
    expect(limits).toEqual(["12", "24"]);
  });

  it("explique un fil encore vide", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: () => jsonResponse(200, { articles: [], sources: [], lastCollectedAt: null }),
    });
    await renderAppAt("/markets#actualites");

    const card = await screen.findByRole("region", { name: "Actualités financières" });
    expect(await within(card).findByText("Aucune actualité pour l'instant")).toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: () =>
        isDown
          ? jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Service indisponible." })
          : jsonResponse(200, { articles: [], sources: [], lastCollectedAt: null }),
    });
    await renderAppAt("/markets#actualites");
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: "Actualités financières" });
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Actualités indisponibles");

    isDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await within(card).findByText("Aucune actualité pour l'instant")).toBeInTheDocument();
  });
});
