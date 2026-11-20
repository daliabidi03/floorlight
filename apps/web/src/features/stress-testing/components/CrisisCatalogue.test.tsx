import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  CrisisSheetResponse,
  CrisisSummaryResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { CrisisCatalogue } from "./CrisisCatalogue";

const SUMMARY: CrisisSummaryResponse = {
  code: "TUNISIA_2011",
  name: "Révolution tunisienne",
  country: "Tunisie",
  period: "2011 à 2013",
  summary: "La révolution de 2011 met fin au régime de Ben Ali.",
  firstYear: 2011,
  lastYear: 2013,
};

const SHEET: CrisisSheetResponse = {
  ...SUMMARY,
  causes: ["Un chômage élevé et des disparités régionales persistantes."],
  bankEffects: ["Les créances classées augmentent fortement en 2011."],
  citedFigures: [
    {
      label: "Créances classées des banques résidentes, fin 2011",
      value: "7 milliards de dinars, part de 13,3 %",
      reference: 1,
      page: "p. 40",
    },
  ],
  dataFigures: [
    {
      label: "Croissance du PIB au plus bas",
      value: -2.047,
      unit: "%",
      year: 2011,
      source: "Banque mondiale, World Development Indicators (CC BY 4.0)",
    },
  ],
  timeline: [{ when: "2011", text: "La révolution met fin au régime de Ben Ali.", reference: 0 }],
  references: [
    {
      title: "The Unfinished Revolution",
      publisher: "Banque mondiale",
      url: "https://www.worldbank.org/en/country/tunisia/publication/unfinished-revolution",
      published: "2014",
    },
    {
      title: "Rapport annuel sur la supervision bancaire 2011",
      publisher: "Banque centrale de Tunisie",
      url: "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2011.pdf",
      published: "2012",
    },
  ],
  shocks: [
    {
      variable: "GDP_GROWTH",
      label: "Croissance du PIB",
      unit: "points",
      values: [-5.46, 0.8, -0.99],
    },
  ],
  rateSource: null,
};

describe("les crises rejouées et leur fiche (EXT-163, EXT-164)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ouvre la fiche d'une crise : chiffres sourcés, frise, chocs et références", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/crises": () => jsonResponse(200, [SUMMARY]),
      "GET /api/v1/risk-lab/crises/TUNISIA_2011": () => jsonResponse(200, SHEET),
    });
    renderWithQueryClient(<CrisisCatalogue />);

    await user.click(await screen.findByRole("button", { name: /Révolution tunisienne/ }));

    const sheet = await screen.findByRole("dialog", { name: "Révolution tunisienne" });
    // Un chiffre cité porte sa source et sa page ; un chiffre tiré des séries, son année
    expect(await within(sheet).findByText(/13,3 %/)).toBeVisible();
    expect(within(sheet).getByText("Banque centrale de Tunisie, p. 40")).toBeVisible();
    expect(within(sheet).getByText("en 2011", { selector: "span" })).toBeVisible();
    // La frise garde la précision de la source : l'année seule
    expect(within(sheet).getByText("2011", { selector: "time" })).toBeVisible();
    // Aucun taux publié : la fiche le dit au lieu d'inventer un choc
    expect(within(sheet).getByText(/Aucun taux publié pour ce pays/)).toBeVisible();
    const links = within(sheet).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      SHEET.references.map((reference) => reference.url),
    );
  });

  it("dit quand le catalogue ne répond pas, et propose de réessayer", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/crises": () =>
        jsonResponse(503, { status: 503, detail: "Le Risk Lab ne répond pas." }),
    });
    renderWithQueryClient(<CrisisCatalogue />);

    expect(await screen.findByText("Le Risk Lab ne répond pas.")).toBeVisible();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeEnabled();
  });

  it("rejoue une crise sur une banque depuis sa fiche (EXT-188)", async () => {
    const user = userEvent.setup();
    const replay = vi.fn();
    stubPlatform({
      "GET /api/v1/risk-lab/crises": () => jsonResponse(200, [SUMMARY]),
      "GET /api/v1/risk-lab/crises/TUNISIA_2011": () => jsonResponse(200, SHEET),
    });
    renderWithQueryClient(<CrisisCatalogue onReplay={replay} />);

    await user.click(await screen.findByRole("button", { name: /Révolution tunisienne/ }));
    await user.click(await screen.findByRole("button", { name: "Rejouer sur une banque" }));

    expect(replay).toHaveBeenCalledWith("TUNISIA_2011");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
