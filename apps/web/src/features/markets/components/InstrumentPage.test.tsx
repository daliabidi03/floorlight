import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeInstrumentDetail, fakeMarket, marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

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
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente une obligation : émetteur, coupon, échéance, émission type", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([TREASURY_2035]) });
    renderAppAt("/markets/UST-2035");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Trésor US 4,25 % 2035/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Trésor des États-Unis")).toBeInTheDocument();
    expect(screen.getByText("Coupon annuel").closest("div")?.querySelector("dd")).toHaveTextContent(
      /^4,25\s%$/,
    );
    expect(screen.getByText("Échéance").closest("div")?.querySelector("dd")).toHaveTextContent(
      "15/11/2035",
    );
    expect(screen.getByText(/Émission type/)).toBeInTheDocument();
  });

  it("explique chaque caractéristique par une bulle du glossaire central (EXT-08)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([TREASURY_2035]) });
    renderAppAt("/markets/UST-2035");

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
    renderAppAt("/markets/UST-2035");

    const sessions = await screen.findByRole("list", { name: "Séances de la semaine" });
    expect(sessions).toHaveTextContent("lundi 09:30 → lundi 16:00");
    expect(sessions).toHaveTextContent("pré-ouverture 180 min avant");
    // Clôture à 20:00 UTC = 21:00 à Tunis (fuseau des préférences de test).
    expect(screen.getByText("27/10/2026 21:00")).toBeInTheDocument();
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
    renderAppAt("/markets/ZZZ");

    expect(await screen.findByText("Instrument introuvable")).toBeInTheDocument();
    expect(screen.getByText(/Aucun instrument ne porte le symbole ZZZ/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });
});
