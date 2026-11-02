import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sentJson, sessionHandlers, stubPlatform } from "@/test/fake-api";
import {
  instrumentAdminHandlers,
  marketHandlers,
  newsFeedsHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { useToastStore } from "@/shared/ui/toast-store";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();

async function openMarketData(handlers = newsFeedsHandlers()) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(ADMIN),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...instrumentAdminHandlers(),
    "GET /api/v1/me/saved-views": () => jsonResponse(200, []),
    ...handlers,
  });
  await renderAppAt("/admin/market-data");
  return fetchSpy;
}

/** Ouvre le détail d'un instrument depuis sa première colonne : un panneau latéral. */
async function openInstrument(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  const table = await screen.findByRole("table", { name: "Instruments du catalogue" });
  await user.click(within(table).getByRole("button", { name }));
  return screen.findByRole("dialog", { name });
}

/** Ouvre l'onglet des flux d'actualités. */
async function openNewsTab(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("tab", { name: "Flux d'actualités" }));
}

function sentTo(fetchSpy: ReturnType<typeof stubPlatform>, method: string, path: string): unknown {
  const call = fetchSpy.mock.calls.find(
    ([url, init]) => init?.method === method && url.endsWith(path),
  );
  return sentJson(call?.[1]);
}

describe("Données de marché et actualités (ADM-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les flux actifs avec leur dernière lecture et leur erreur", async () => {
    const user = userEvent.setup();
    await openMarketData();
    await openNewsTab(user);

    const table = await screen.findByRole("table", { name: "Flux d'actualités" });
    const ecb = within(table).getByText("Banque centrale européenne").closest("tr");
    expect(ecb).toHaveTextContent("ECB_PRESS · Anglais");
    expect(ecb).toHaveTextContent("Zone euro");
    // 03:00 UTC = 04:00 à Tunis (fuseau des préférences de test)
    expect(ecb).toHaveTextContent("28/10/2026 04:00");
    const boe = within(table).getByText("Banque d'Angleterre").closest("tr");
    expect(boe).toHaveTextContent("Erreur : HTTP 404");
    // Le flux archivé n'apparaît qu'en choisissant « Archivés »
    expect(within(table).queryByText("Yahoo Finance")).not.toBeInTheDocument();
  });

  it("cherche sans tenir compte des accents, et montre les flux archivés à la demande", async () => {
    const user = userEvent.setup();
    await openMarketData();
    await openNewsTab(user);

    await user.type(await screen.findByLabelText("Rechercher un flux"), "europeenne");
    const table = screen.getByRole("table", { name: "Flux d'actualités" });
    expect(within(table).getAllByRole("row")).toHaveLength(2); // en-tête + 1 flux
    await user.clear(screen.getByLabelText("Rechercher un flux"));
    await user.click(screen.getByRole("radio", { name: "Archivés" }));

    const archived = screen.getByRole("table", { name: "Flux d'actualités" });
    expect(within(archived).getByText("Yahoo Finance").closest("tr")).toHaveTextContent("KO");
    expect(within(archived).getByRole("button", { name: "Réactiver YAHOO_KO" })).toBeVisible();
  });

  it("filtre les flux dans la fenêtre « Filtres » : chaque choix dit combien de flux il donne", async () => {
    const user = userEvent.setup();
    await openMarketData();
    await openNewsTab(user);
    await screen.findByRole("table", { name: "Flux d'actualités" });
    expect(screen.getByRole("status")).toHaveTextContent("2 flux affichés sur 3");

    await user.click(screen.getByRole("button", { name: "Filtres" }));
    const dialog = await screen.findByRole("dialog", { name: "Filtrer les flux" });
    await user.click(within(dialog).getByRole("button", { name: "En erreur, 1 résultat" }));
    await user.click(within(dialog).getByRole("button", { name: "Voir 1 flux" }));

    const table = screen.getByRole("table", { name: "Flux d'actualités" });
    expect(within(table).getAllByRole("row")).toHaveLength(2); // en-tête + 1 flux
    expect(within(table).getByText("Banque d'Angleterre")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filtres (1)" })).toBeInTheDocument();
    const chips = screen.getByRole("list", { name: "Filtres actifs" });
    await user.click(
      within(chips).getByRole("button", { name: "Retirer le filtre : Lecture en erreur" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("2 flux affichés sur 3");
  });

  it("trouve un flux par sa zone écrite en clair", async () => {
    const user = userEvent.setup();
    await openMarketData();
    await openNewsTab(user);

    await user.type(await screen.findByLabelText("Rechercher un flux"), "royaume");
    const table = screen.getByRole("table", { name: "Flux d'actualités" });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByText("Banque d'Angleterre")).toBeInTheDocument();
  });

  it("ajoute un flux : code, source, éditeur, adresse, langue, thème, zones et instruments envoyés", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();
    await openNewsTab(user);

    await user.click(await screen.findByRole("button", { name: "Ajouter un flux" }));
    const dialog = await screen.findByRole("dialog", { name: "Ajouter un flux d'actualités" });
    await user.type(within(dialog).getByLabelText("Code"), "BIS_PRESS");
    await user.type(
      within(dialog).getByLabelText("Éditeur"),
      "Banque des règlements internationaux",
    );
    await user.type(
      within(dialog).getByLabelText("Adresse du flux RSS"),
      "https://www.bis.org/doclist/all_pressrels.rss",
    );
    await user.selectOptions(within(dialog).getByLabelText("Thème des titres"), "CENTRAL_BANKS");
    await user.click(within(dialog).getByLabelText("Zone euro"));
    await user.click(within(dialog).getByLabelText("Tunisie"));
    await user.click(await within(dialog).findByRole("checkbox", { name: /EURUSD/ }));
    await user.click(within(dialog).getByRole("button", { name: "Ajouter" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Flux ajouté");
    });
    expect(sentTo(fetchSpy, "POST", "/news-feeds")).toEqual({
      code: "BIS_PRESS",
      source: "ECB_RSS",
      publisher: "Banque des règlements internationaux",
      url: "https://www.bis.org/doclist/all_pressrels.rss",
      language: "en",
      theme: "CENTRAL_BANKS",
      zones: ["EA", "TN"],
      symbols: ["EURUSD"],
    });
  });

  it("explique dans la fenêtre une adresse refusée par le serveur", async () => {
    const user = userEvent.setup();
    await openMarketData(
      newsFeedsHandlers(undefined, () =>
        jsonResponse(422, {
          status: 422,
          code: "FEED_ADDRESS_NOT_ALLOWED",
          detail: "L'adresse doit désigner un site public, pas un service du réseau interne.",
        }),
      ),
    );
    await openNewsTab(user);

    await user.click(await screen.findByRole("button", { name: "Modifier ECB_PRESS" }));
    const dialog = await screen.findByRole("dialog", { name: "Modifier ECB_PRESS" });
    const address = within(dialog).getByLabelText("Adresse du flux RSS");
    await user.clear(address);
    await user.type(address, "https://core-api/internal");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    expect(await within(dialog).findByText(/pas un service du réseau interne/)).toBeVisible();
  });

  it("refuse une adresse sans https avant tout envoi", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();
    await openNewsTab(user);

    await user.click(await screen.findByRole("button", { name: "Ajouter un flux" }));
    const dialog = await screen.findByRole("dialog", { name: "Ajouter un flux d'actualités" });
    await user.type(within(dialog).getByLabelText("Code"), "BIS_PRESS");
    await user.type(within(dialog).getByLabelText("Éditeur"), "BRI");
    await user.type(within(dialog).getByLabelText("Adresse du flux RSS"), "http://www.bis.org/rss");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter" }));

    expect(await within(dialog).findByText("L'adresse doit commencer par https://.")).toBeVisible();
    expect(sentTo(fetchSpy, "POST", "/news-feeds")).toBeNull();
  });

  it("archive un flux en renvoyant la version lue", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();
    await openNewsTab(user);

    await user.click(await screen.findByRole("button", { name: "Archiver ECB_PRESS" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Flux archivé");
    });
    expect(sentTo(fetchSpy, "PUT", "/news-feeds/ECB_PRESS/status")).toEqual({
      isActive: false,
      version: 2,
    });
  });
});

describe("Instruments et sources de données (ADM-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les instruments actifs avec leur place, leurs caractéristiques et leur prix", async () => {
    await openMarketData();

    const table = await screen.findByRole("table", { name: "Instruments du catalogue" });
    const coca = within(table).getByText("Coca-Cola").closest("tr");
    expect(coca).toHaveTextContent("KO · Action");
    expect(coca).toHaveTextContent("New York Stock Exchange");
    expect(coca).toHaveTextContent("Consommation de base");
    expect(coca).toHaveTextContent("91,18 USD");
    const bond = within(table).getByText("Trésor US 3,75 % 2028").closest("tr");
    expect(bond).toHaveTextContent(/Coupon 3,75\s%, échéance 31\/10\/2028/);
    // Sanofi est archivé : il n'apparaît qu'en choisissant « Archivés », lu au serveur
    expect(within(table).queryByText("Sanofi")).not.toBeInTheDocument();
  });

  it("cherche et filtre par le serveur, et montre les archivés à la demande", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();
    await screen.findByRole("table", { name: "Instruments du catalogue" });

    await user.click(screen.getByRole("radio", { name: "Archivés" }));
    const archived = await screen.findByRole("table", { name: "Instruments du catalogue" });
    expect(await within(archived).findByText("Sanofi")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Rechercher un instrument"), "zzz");

    expect(await screen.findByText("Aucun instrument ne correspond")).toBeInTheDocument();
    const urls = fetchSpy.mock.calls.map(([url]) => url);
    expect(urls.some((url) => url.includes("status=ARCHIVED"))).toBe(true);
    expect(urls.some((url) => url.includes("query=zzz"))).toBe(true);
  });

  it("filtre par classe d'actifs dans la fenêtre « Filtres », lu au serveur", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();
    await screen.findByRole("table", { name: "Instruments du catalogue" });

    await user.click(screen.getByRole("button", { name: "Filtres" }));
    const dialog = await screen.findByRole("dialog", { name: "Filtrer les instruments" });
    await user.selectOptions(within(dialog).getByLabelText("Classe d'actifs"), "BOND");
    await user.click(
      await within(dialog).findByRole("button", { name: /^Voir \d+ instruments?$/ }),
    );

    expect(screen.getByRole("button", { name: "Filtres (1)" })).toBeInTheDocument();
    const chips = screen.getByRole("list", { name: "Filtres actifs" });
    expect(within(chips).getByText("Obligations")).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([url]) => url.includes("assetClass=BOND"))).toBe(true);
    });
  });

  it("ajoute une action : la place donne la devise, seul le secteur de sa classe est envoyé", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();

    await user.click(await screen.findByRole("button", { name: "Ajouter un instrument" }));
    const dialog = await screen.findByRole("dialog", { name: "Ajouter un instrument" });
    await user.selectOptions(within(dialog).getByLabelText("Place de cotation"), "EURONEXT_PARIS");
    await user.type(within(dialog).getByLabelText("Symbole"), "NESN");
    await user.type(within(dialog).getByLabelText("Nom"), "Nestlé");
    await user.type(
      within(dialog).getByLabelText("Description"),
      "Action d'une entreprise suisse.",
    );
    await user.selectOptions(within(dialog).getByLabelText("Secteur"), "CONSUMER_STAPLES");
    await user.type(within(dialog).getByLabelText("Prix de départ (EUR)"), "88.4");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Instrument ajouté");
    });
    expect(sentTo(fetchSpy, "POST", "/admin/instruments")).toEqual({
      symbol: "NESN",
      name: "Nestlé",
      assetClass: "EQUITY",
      marketCode: "EURONEXT_PARIS",
      tickSize: "0.01",
      lotSize: "1",
      description: "Action d'une entreprise suisse.",
      historySymbol: null,
      referencePrice: "88.4",
      terms: { sector: "CONSUMER_STAPLES" },
    });
  });

  it("ajoute une obligation : prix calculé sur la courbe, coupon envoyé en décimale", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();

    await user.click(await screen.findByRole("button", { name: "Ajouter un instrument" }));
    const dialog = await screen.findByRole("dialog", { name: "Ajouter un instrument" });
    await user.selectOptions(within(dialog).getByLabelText("Classe d'actifs"), "BOND");
    await user.selectOptions(within(dialog).getByLabelText("Place de cotation"), "BONDS_EUR");
    expect(within(dialog).queryByLabelText(/Prix de départ/)).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/calculé sur la courbe des taux de sa devise \(EUR\)/),
    ).toBeVisible();
    await user.type(within(dialog).getByLabelText("Symbole"), "BUND-2030");
    await user.type(within(dialog).getByLabelText("Nom"), "Bund 2,50 % 2030");
    await user.type(within(dialog).getByLabelText("Description"), "Obligation d'État.");
    await user.type(within(dialog).getByLabelText("Émetteur"), "Allemagne");
    await user.type(within(dialog).getByLabelText("Coupon annuel (%)"), "2.5");
    await user.type(within(dialog).getByLabelText("Échéance"), "2030-08-15");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Instrument ajouté");
    });
    expect(sentTo(fetchSpy, "POST", "/admin/instruments")).toMatchObject({
      assetClass: "BOND",
      marketCode: "BONDS_EUR",
      tickSize: "0.001",
      referencePrice: null,
      terms: {
        issuer: "Allemagne",
        issuerCountry: null,
        couponRate: "0.025",
        maturityDate: "2030-08-15",
        couponFrequency: 1,
        creditSpreadBps: 0,
      },
    });
  });

  it("refuse une action sans secteur choisi, et le dit sous la liste", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();

    await user.click(await screen.findByRole("button", { name: "Ajouter un instrument" }));
    const dialog = await screen.findByRole("dialog", { name: "Ajouter un instrument" });
    await user.type(within(dialog).getByLabelText("Symbole"), "NESN");
    await user.type(within(dialog).getByLabelText("Nom"), "Nestlé");
    await user.type(within(dialog).getByLabelText("Description"), "Action.");
    await user.type(within(dialog).getByLabelText("Prix de départ (USD)"), "88.4");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter" }));

    const sector = within(dialog).getByLabelText("Secteur");
    expect(sector).toHaveAttribute("aria-invalid", "true");
    expect(sector).toHaveAccessibleDescription("Choisissez le secteur.");
    // Rien n'est envoyé au serveur
    expect(sentTo(fetchSpy, "POST", "/admin/instruments")).toBeNull();
  });

  it("explique dans la fenêtre un ajout refusé par le serveur", async () => {
    const user = userEvent.setup();
    await openMarketData(
      instrumentAdminHandlers(() =>
        jsonResponse(409, {
          status: 409,
          code: "INSTRUMENT_SYMBOL_TAKEN",
          detail: "Un instrument porte déjà le symbole KO.",
        }),
      ),
    );

    await user.click(await screen.findByRole("button", { name: "Ajouter un instrument" }));
    const dialog = await screen.findByRole("dialog", { name: "Ajouter un instrument" });
    await user.type(within(dialog).getByLabelText("Symbole"), "KO");
    await user.type(within(dialog).getByLabelText("Nom"), "Coca");
    await user.type(within(dialog).getByLabelText("Description"), "Action.");
    await user.selectOptions(within(dialog).getByLabelText("Secteur"), "CONSUMER_STAPLES");
    await user.type(within(dialog).getByLabelText("Prix de départ (USD)"), "90");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter" }));

    expect(
      await within(dialog).findByText("Un instrument porte déjà le symbole KO."),
    ).toBeVisible();
  });

  it("modifie le secteur d'une action, sans toucher aux caractéristiques financières", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();

    const panel = await openInstrument(user, /Coca-Cola/);
    await user.click(within(panel).getByRole("button", { name: "Modifier KO" }));
    const dialog = await screen.findByRole("dialog", { name: "Modifier KO" });
    expect(within(dialog).queryByLabelText(/Pas de cotation/)).not.toBeInTheDocument();
    // Un des 11 secteurs communs (ADR-016 D3), plus de texte libre
    const sector = within(dialog).getByLabelText("Secteur");
    expect(sector).toHaveValue("CONSUMER_STAPLES");
    expect(within(sector).getAllByRole("option")).toHaveLength(11);
    await user.selectOptions(sector, "CONSUMER_DISCRETIONARY");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Instrument modifié");
    });
    expect(sentTo(fetchSpy, "PUT", "/admin/instruments/KO")).toEqual({
      name: "Coca-Cola",
      description: "Action : une part du capital de l'entreprise, cotée en bourse.",
      historySymbol: "KO",
      sector: "CONSUMER_DISCRETIONARY",
      unit: null,
      issuer: null,
      issuerCountry: null,
      version: 1,
    });
  });

  it("archive un instrument en renvoyant la version lue", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();

    const panel = await openInstrument(user, /Coca-Cola/);
    await user.click(within(panel).getByRole("button", { name: "Archiver KO" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Instrument archivé");
    });
    expect(sentTo(fetchSpy, "PUT", "/admin/instruments/KO/status")).toEqual({
      isActive: false,
      version: 1,
    });
  });

  it("corrige la licence d'une source citée", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openMarketData();

    await user.click(await screen.findByRole("tab", { name: "Sources de données" }));
    const table = await screen.findByRole("table", { name: "Sources de données citées" });
    expect(
      within(table).getByText("Yahoo Finance (graphique journalier)").closest("tr"),
    ).toHaveTextContent("YAHOO_FINANCE · Jeu de données");
    expect(
      within(table).getByText("Moteur de marché Floorlight (mode Simulé)").closest("tr"),
    ).toHaveTextContent("Sans objet");
    await user.click(within(table).getByRole("button", { name: "Modifier YAHOO_FINANCE" }));
    const dialog = await screen.findByRole("dialog", { name: "Modifier YAHOO_FINANCE" });
    const licence = within(dialog).getByLabelText("Licence ou conditions d'utilisation");
    await user.clear(licence);
    await user.type(licence, "Conditions de Yahoo, relues le 28/10/2026");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Source modifiée");
    });
    expect(sentTo(fetchSpy, "PUT", "/data-sources/YAHOO_FINANCE")).toEqual({
      name: "Yahoo Finance (graphique journalier)",
      url: "https://finance.yahoo.com",
      licence: "Conditions de Yahoo, relues le 28/10/2026",
      version: 1,
    });
  });

  it("retrouve une source par son code, son nom ou sa licence, sans accents ni majuscules", async () => {
    const user = userEvent.setup();
    await openMarketData();

    await user.click(await screen.findByRole("tab", { name: "Sources de données" }));
    const table = await screen.findByRole("table", { name: "Sources de données citées" });
    await user.type(screen.getByLabelText("Rechercher une source"), "yahoo");

    expect(
      within(table).getByRole("button", { name: "Modifier YAHOO_FINANCE" }),
    ).toBeInTheDocument();
    expect(
      within(table).queryByText("Moteur de marché Floorlight (mode Simulé)"),
    ).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("Rechercher une source"));
    await user.type(screen.getByLabelText("Rechercher une source"), "zzzz");
    expect(await screen.findByText("Aucune source")).toBeInTheDocument();
  });

  it("filtre les sources par nature, chaque pilule disant combien elle en donne", async () => {
    const user = userEvent.setup();
    await openMarketData();

    await user.click(await screen.findByRole("tab", { name: "Sources de données" }));
    const table = await screen.findByRole("table", { name: "Sources de données citées" });
    expect(screen.getByRole("status")).toHaveTextContent("2 sources affichées sur 2");
    await user.click(screen.getByRole("radio", { name: "Modèle, 1 résultat" }));

    expect(screen.getByRole("status")).toHaveTextContent("1 source affichée sur 2");
    expect(within(table).queryByText(/Yahoo Finance/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Toutes, 2 résultats" }));
    expect(screen.getByRole("status")).toHaveTextContent("2 sources affichées sur 2");
  });
});
