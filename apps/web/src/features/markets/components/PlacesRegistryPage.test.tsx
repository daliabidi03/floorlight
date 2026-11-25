import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  PlaceRegistryResponse,
  RegisteredPlaceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

const LIST = "GET /api/v1/market/public/place-registry";
const PARIS: RegisteredPlaceResponse = {
  mic: "XPAR",
  name: "Euronext Paris",
  isoName: "EURONEXT - EURONEXT PARIS",
  countryCode: "FR",
  city: "Paris",
  timezone: "Europe/Paris",
  website: "https://www.euronext.com",
  isWfeMember: false,
  marketCode: "EURONEXT_PARIS",
  sessionState: "OPEN",
  nextChangeAt: "2026-11-09T16:30:00Z",
  indexName: "CAC 40",
  indexSymbol: "CAC40",
  components: "IMPORTED",
  componentCount: 40,
};
const AMMAN: RegisteredPlaceResponse = {
  ...PARIS,
  mic: "XAMM",
  name: "Amman Stock Exchange",
  isoName: "AMMAN STOCK EXCHANGE",
  countryCode: "JO",
  city: "Amman",
  timezone: "Asia/Amman",
  website: "https://www.exchange.jo",
  isWfeMember: true,
  marketCode: null,
  sessionState: null,
  nextChangeAt: null,
  indexName: "ASE General",
  indexSymbol: null,
  components: "NO_FREE_LIST",
  componentCount: 0,
};
const REGISTRY: PlaceRegistryResponse = {
  places: [PARIS, AMMAN],
  builtAt: "2026-11-07",
  sources: [
    {
      code: "ISO_MIC_LIST",
      name: "ISO 10383, codes MIC des places de marché",
      url: "https://www.iso20022.org/market-identifier-codes",
      licence: "Liste publique",
      retrievedAt: "2026-11-07T00:00:00Z",
    },
  ],
};

function stubRegistry() {
  stubPlatform({
    ...ANONYMOUS_HANDLERS,
    ...homeHandlers(),
    [LIST]: () => jsonResponse(200, REGISTRY),
    [`${LIST}/XAMM`]: () => jsonResponse(200, { place: AMMAN, market: null }),
    [`${LIST}/ZZZZ`]: () =>
      jsonResponse(404, { title: "Introuvable", detail: "Place inconnue : ZZZZ.", status: 404 }),
  });
}

describe("toutes les places du monde (EXT-24, EXT-25)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste chaque place, et dit quand ses horaires ne sont pas connus", async () => {
    stubRegistry();
    await renderAppAt("/markets/places");

    const table = await screen.findByRole("table", { name: "Places boursières du monde" });
    expect(within(table).getByRole("row", { name: /Euronext Paris/ })).toHaveTextContent("France");
    expect(within(table).getByRole("row", { name: /Amman/ })).toHaveTextContent(
      "Horaires non connus",
    );
    expect(screen.getByRole("link", { name: /ISO 10383/ })).toHaveAttribute(
      "href",
      "https://www.iso20022.org/market-identifier-codes",
    );
  });

  it("dit ce que la planète compte de plus, et lit chaque fuseau en clair (EXT-241, V-01, V-03)", async () => {
    stubRegistry();
    await renderAppAt("/markets/places");

    const table = await screen.findByRole("table", { name: "Places boursières du monde" });
    expect(
      screen.getByText(
        /La planète compte aussi les changes, les emprunts d'État et les contrats à terme/,
      ),
    ).toBeInTheDocument();
    const paris = within(table).getByRole("row", { name: /Euronext Paris/ });
    expect(paris).toHaveTextContent(/UTC\+[12], heure d.Europe centrale/);
    expect(table).not.toHaveTextContent(/Europe\/Paris|Asia\/Amman/);
  });

  it("filtre par pays et par état", async () => {
    stubRegistry();
    await renderAppAt("/markets/places");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Places boursières du monde" });

    await user.type(screen.getByLabelText("Rechercher une place"), "jordanie");
    expect(within(table).queryByRole("row", { name: /Euronext Paris/ })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText("Rechercher une place"));
    await user.click(screen.getByRole("button", { name: /Ouvertes maintenant/ }));
    expect(within(table).queryByRole("row", { name: /Amman/ })).not.toBeInTheDocument();
  });

  it("une place sans horaires ni cours le dit sur sa fiche, avec son site officiel", async () => {
    stubRegistry();
    await renderAppAt("/markets/places/XAMM");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Amman Stock Exchange/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/aucune source gratuite et autorisée/)).toBeInTheDocument();
    // Le fuseau en clair, jamais l'identifiant technique « Asia/Amman » (V-03)
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /En savoir plus : Amman Stock Exchange/ }));
    expect(await screen.findByText(/fuseau UTC\+3/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Asia/Amman");
    expect(screen.getByText(/aucune liste officielle gratuite/)).toBeInTheDocument();
    expect(screen.getByText(/ne devine pas l'état de cette place/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ouvrir le site officiel/ })).toHaveAttribute(
      "href",
      "https://www.exchange.jo",
    );
  });

  it("une place inconnue renvoie vers la liste", async () => {
    stubRegistry();
    await renderAppAt("/markets/places/ZZZZ");

    expect(await screen.findByText("Place introuvable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les places" })).toHaveAttribute(
      "href",
      "/markets/places",
    );
  });
});
