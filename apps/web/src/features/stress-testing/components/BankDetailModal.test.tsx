import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  BankDetailResponse,
  BankSummaryResponse,
  StressRunSummaryResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { BankDetailModal } from "./BankDetailModal";

const SUMMARY: BankSummaryResponse = {
  code: "TN-STB",
  name: "STB",
  bankType: "CONVENTIONAL",
  origin: "REPORTED",
  totalAssets: 14934.035,
  baseYear: 2024,
  indicators: [],
  isListed: true,
  country: "TN",
};

const DETAIL: BankDetailResponse = {
  ...SUMMARY,
  fullName: "Société Tunisienne de Banque",
  balance: [],
  assumptions: ["Créances classées : non publiées, taux du secteur appliqué aux engagements."],
  reported: [],
  figures: [
    {
      label: "Total des actifs",
      value: 14934.035,
      unit: "MDT",
      origin: "REPORTED",
      pages: [2],
      method: "",
    },
    {
      label: "Créances classées",
      value: 1790.9,
      unit: "MDT",
      origin: "ESTIMATED",
      pages: [],
      method: "non publiées : taux du secteur conventionnel (15,2 %, BCT 2024)",
    },
  ],
  source: {
    name: "STB, États financiers au 31 décembre 2024 (avis des sociétés, CMF)",
    url: "https://www.cmf.tn/sites/default/files/pdfs/emetteurs/informations/rapports-societes/stb_efd311224.pdf",
    licence: "Publication légale des sociétés cotées",
    published: "2025",
    retrieved: "2026-11-18",
  },
};

const PAST_RUN: StressRunSummaryResponse = {
  id: "run-7",
  scenarioCode: "RECESSION",
  scenarioName: "Récession",
  computedAt: "2026-11-18T10:00:00Z",
  horizon: 3,
  baseYear: 2024,
  years: [2025, 2026, 2027],
  severity: "SEVERE",
  isPublished: false,
  testedBanks: [
    {
      code: "TN-STB",
      name: "STB",
      solvencyStart: 0.142,
      solvencyLowest: 0.098,
      worstZone: "ORANGE",
    },
  ],
};

describe("la fiche d'une banque cotée (EXT-171, EXT-174)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit pour chaque chiffre s'il est lu, avec sa page, ou estimé, avec sa méthode", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/banks/TN-STB": () => jsonResponse(200, DETAIL),
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [PAST_RUN]),
    });
    renderWithQueryClient(
      <MemoryRouter>
        <BankDetailModal bank={SUMMARY} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "STB" }));
    const dialog = await screen.findByRole("dialog", { name: "STB" });
    expect(await within(dialog).findByText("Société Tunisienne de Banque")).toBeVisible();
    expect(within(dialog).getByText("Cotée à la Bourse de Tunis")).toBeVisible();
    // Ses résultats passés : le test où elle figurait, son départ et son plus bas (EXT-174)
    const past = await within(dialog).findByRole("link", { name: "Récession, sévère" });
    expect(past).toHaveAttribute("href", "/stress-testing/results/run-7");
    expect(past.parentElement).toHaveTextContent(/14,2\s%\s→\s9,8\s%/);
    await user.click(within(dialog).getByText("D'où vient chaque chiffre"));

    const table = within(dialog).getByRole("table", {
      name: "D'où vient chaque chiffre du profil",
    });
    const [, reported, estimated] = within(table).getAllByRole("row");
    expect(reported).toHaveTextContent(/Total des actifs.*Lu.*p\. 2/);
    expect(estimated).toHaveTextContent(/Créances classées.*Estimé.*taux du secteur/);
    expect(within(dialog).getByText(/Relevé le 18\/11\/2026/)).toBeVisible();
    expect(within(dialog).getByRole("link", { name: /STB, États financiers/ })).toHaveAttribute(
      "href",
      DETAIL.source.url,
    );
  });

  it("donne le superviseur, la date des chiffres et, pour une banque de l'EBA, le résultat officiel face au nôtre (EXT-186)", async () => {
    const user = userEvent.setup();
    const bnp = {
      ...DETAIL,
      code: "EBA-R0MUWSFPU8MPRO8K5P83",
      name: "BNP Paribas S.A.",
      fullName: "BNP Paribas S.A.",
      country: "FR",
      currency: "EUR",
      authority: "EBA",
      isListed: false,
      figures: [],
    };
    stubPlatform({
      "GET /api/v1/risk-lab/banks/EBA-R0MUWSFPU8MPRO8K5P83": () => jsonResponse(200, bnp),
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, []),
      "GET /api/v1/risk-lab/supervisory-comparisons": () =>
        jsonResponse(200, {
          answer: "",
          closeCount: 1,
          rankCorrelation: 1,
          medianEbaDepletion: 2.3,
          medianOurDepletion: 3.8,
          method: "",
          sources: [],
          banks: [
            {
              bankCode: "EBA-R0MUWSFPU8MPRO8K5P83",
              name: "BNP Paribas S.A.",
              country: "FR",
              ebaStart: 11,
              ebaMinimum: 8.7,
              ebaDepletion: 2.3,
              ourStart: 12.9,
              ourMinimum: 9.1,
              ourDepletion: 3.8,
              gap: 1.5,
              mainDriver: "Taux d'intérêt",
              reason: "Plus de baisse que l'EBA, surtout par les marchés et les taux.",
            },
          ],
        }),
    });
    renderWithQueryClient(
      <MemoryRouter>
        <BankDetailModal bank={{ code: bnp.code, name: bnp.name }} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "BNP Paribas S.A." }));
    const dialog = await screen.findByRole("dialog", { name: "BNP Paribas S.A." });
    expect(await within(dialog).findByText("Transparence de l'EBA 2025")).toBeVisible();
    expect(within(dialog).getByText("31/12/2024")).toBeVisible();
    const official = await within(dialog).findByRole("region", {
      name: "Résultat officiel face au nôtre",
    });
    expect(official).toHaveTextContent(/2,3\spt/);
    expect(official).toHaveTextContent(/3,8\spt/);
    expect(official).toHaveTextContent(/\+1,5\spt/);
  });
});
