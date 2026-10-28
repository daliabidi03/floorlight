import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sentJson, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { marketHandlers, newsFeedsHandlers, quoteHandlers } from "@/test/fake-market";
import { useToastStore } from "@/shared/ui/toast-store";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();

function openMarketData(handlers = newsFeedsHandlers()) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(ADMIN),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...handlers,
  });
  renderAppAt("/admin/market-data");
  return fetchSpy;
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
    openMarketData();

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
    openMarketData();

    await user.type(await screen.findByLabelText("Rechercher un flux"), "europeenne");
    const table = screen.getByRole("table", { name: "Flux d'actualités" });
    expect(within(table).getAllByRole("row")).toHaveLength(2); // en-tête + 1 flux
    await user.clear(screen.getByLabelText("Rechercher un flux"));
    await user.click(screen.getByRole("radio", { name: "Archivés" }));

    const archived = screen.getByRole("table", { name: "Flux d'actualités" });
    expect(within(archived).getByText("Yahoo Finance").closest("tr")).toHaveTextContent("KO");
    expect(within(archived).getByRole("button", { name: "Réactiver YAHOO_KO" })).toBeVisible();
  });

  it("ajoute un flux : code, source, éditeur, adresse, langue, zones et instruments envoyés", async () => {
    const user = userEvent.setup();
    const fetchSpy = openMarketData();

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
    await user.click(within(dialog).getByLabelText("Zone euro"));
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
      zones: ["EA"],
      symbols: ["EURUSD"],
    });
  });

  it("explique dans la fenêtre une adresse refusée par le serveur", async () => {
    const user = userEvent.setup();
    openMarketData(
      newsFeedsHandlers(undefined, () =>
        jsonResponse(422, {
          status: 422,
          code: "FEED_ADDRESS_NOT_ALLOWED",
          detail: "L'adresse doit désigner un site public, pas un service du réseau interne.",
        }),
      ),
    );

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
    const fetchSpy = openMarketData();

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
    const fetchSpy = openMarketData();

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
