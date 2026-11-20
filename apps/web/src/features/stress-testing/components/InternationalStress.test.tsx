import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  BankSummaryResponse,
  SupervisoryComparisonResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { BankSearchPanel } from "./BankSearchPanel";
import { SupervisoryComparisonCard } from "./SupervisoryComparisonCard";

const COMPARISON: SupervisoryComparisonResponse = {
  answer:
    "Sur 2 banques, notre chaîne retrouve la baisse de l'EBA à un point près pour 1 ; en médiane, elle voit 1,2 point de baisse en plus.",
  closeCount: 1,
  rankCorrelation: 1,
  medianEbaDepletion: 2.5,
  medianOurDepletion: 3.7,
  method: "Chaque banque du stress test européen 2025 est stressée par notre chaîne.",
  sources: [
    {
      name: "ESRB, scénario macrofinancier du stress test européen 2025 (20/01/2025)",
      url: "https://www.esrb.europa.eu/mppa/stress/shared/pdf/esrb.stress_test250120.macrofinancialscenario~1071d75da3.en.xlsx",
      licence: "Usage libre, ESRB cité",
    },
  ],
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
    {
      bankCode: "EBA-BFXS5XCH7N0Y05NIXW11",
      name: "ABN AMRO Bank N.V.",
      country: "NL",
      ebaStart: 13.9,
      ebaMinimum: 11.2,
      ebaDepletion: 2.7,
      ourStart: 14.5,
      ourMinimum: 11.1,
      ourDepletion: 3.4,
      gap: 0.7,
      mainDriver: "Marchés financiers",
      reason: "Même ordre de grandeur que l'EBA.",
    },
  ],
};

const BANKS: BankSummaryResponse[] = [
  {
    code: "EBA-R0MUWSFPU8MPRO8K5P83",
    name: "BNP Paribas S.A.",
    bankType: "CONVENTIONAL",
    origin: "REPORTED",
    totalAssets: 2_000_000,
    baseYear: 2024,
    indicators: [],
    country: "FR",
    currency: "EUR",
    authority: "EBA",
    sourceUrl: "https://www.eba.europa.eu/assets/TE2025/Full_database/883401/tr_oth.csv",
    solvencyOrigin: "REPORTED",
  },
];

function PickerHarness({ onPicked }: { onPicked: (codes: string[]) => void }) {
  const [codes, setCodes] = useState<string[]>([]);
  return (
    <BankSearchPanel
      banks={[]}
      values={codes}
      maxBanks={8}
      recent={[]}
      onChange={(next) => {
        setCodes(next);
        onPicked(next);
      }}
    />
  );
}

describe("les banques européennes (EXT-172, EXT-173)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("compare notre baisse à celle de l'EBA, banque par banque, avec la raison de l'écart", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/supervisory-comparisons": () => jsonResponse(200, COMPARISON),
    });
    renderWithQueryClient(
      <MemoryRouter>
        <SupervisoryComparisonCard />
      </MemoryRouter>,
    );

    expect(await screen.findByText(COMPARISON.answer)).toBeVisible();
    const figures = screen.getByRole("region", { name: "Notre chaîne face à l'EBA" });
    expect(within(figures).getByText("sur 2")).toBeVisible();
    await user.click(screen.getByText("Voir les données"));
    const table = screen.getByRole("table", {
      name: "Baisse du CET1 de chaque banque, selon l'EBA et selon notre chaîne",
    });
    const bnp = within(table).getByRole("row", { name: /BNP Paribas/ });
    expect(bnp).toHaveTextContent(/France.*2,3\spts.*3,8\spts.*\+1,5\spt/);
    expect(screen.getByRole("link", { name: /ESRB, scénario macrofinancier/ })).toHaveAttribute(
      "href",
      COMPARISON.sources[0]?.url,
    );
  });

  it("montre l'avant et l'après du recalage, jugé sur des banques que le modèle n'a pas vues", async () => {
    const user = userEvent.setup();
    const metrics = (rank: number, gap: number, close: number) => ({
      count: 2,
      rankCorrelation: rank,
      meanGap: gap,
      closeCount: close,
      withinTwo: 2,
      medianDepletion: 2.6,
    });
    stubPlatform({
      "GET /api/v1/risk-lab/supervisory-comparisons": () =>
        jsonResponse(200, {
          ...COMPARISON,
          rankCorrelation: -0.06,
          banks: COMPARISON.banks.map((bank, index) => ({
            ...bank,
            recalibratedDepletion: index === 0 ? 2.4 : 2.9,
          })),
          recalibration: {
            answer: "Recalée, notre estimation s'écarte de l'EBA de 0,9 point en moyenne.",
            method: "La baisse publiée par l'EBA est expliquée par une combinaison de canaux.",
            limit: "Il ne s'applique pas aux banques tunisiennes.",
            intercept: 4.1,
            weights: [{ channel: "EARNINGS", label: "Résultat avant provisions", weight: 0.276 }],
            schemes: [
              {
                scheme: "FIVE_FOLDS",
                label: "Cinq blocs",
                before: metrics(-0.06, 2.61, 1),
                after: metrics(0.69, 0.95, 2),
              },
              {
                scheme: "ONE_COUNTRY",
                label: "Un pays à la fois",
                before: metrics(-0.06, 2.61, 1),
                after: metrics(0.7, 0.96, 2),
              },
            ],
            ablations: [
              {
                kind: "WITHOUT_EARNINGS",
                label: "Les expositions, sans le résultat avant provisions",
                rankCorrelation: 0.15,
                meanGap: 1.31,
              },
            ],
          },
        }),
    });
    renderWithQueryClient(
      <MemoryRouter>
        <SupervisoryComparisonCard />
      </MemoryRouter>,
    );

    const before = await screen.findByRole("region", { name: "Notre chaîne face à l'EBA" });
    expect(before).toHaveTextContent(/Corrélation des rangs\s*-0,06/);
    await user.click(screen.getByRole("radio", { name: "Après : recalée" }));
    const after = screen.getByRole("region", { name: "Recalée face à l'EBA" });
    expect(after).toHaveTextContent(/Corrélation des rangs\s*0,69/);
    expect(after).toHaveTextContent(/Écart moyen\s*1,0/);
    const validation = screen.getByRole("table", { name: /Avant et après le recalage/ });
    expect(within(validation).getByRole("row", { name: /Un pays à la fois/ })).toHaveTextContent(
      /-0,06 → 0,70.*2,6 → 1,0\spt.*1 → 2 sur 2/,
    );
    expect(
      screen.getByText(/Les expositions, sans le résultat avant provisions/),
    ).toBeInTheDocument();
    expect(screen.getByText(/ne s'applique pas aux banques tunisiennes/)).toBeInTheDocument();
  });

  it("ne lit la liste des banques européennes qu'à la demande, puis en ajoute une", async () => {
    const user = userEvent.setup();
    const picked = vi.fn();
    const fetchSpy = stubPlatform({
      "GET /api/v1/risk-lab/international-banks": () => jsonResponse(200, BANKS),
    });
    renderWithQueryClient(<PickerHarness onPicked={picked} />);

    const listCalls = () =>
      fetchSpy.mock.calls.filter(([url]) => url.endsWith("/international-banks"));
    expect(listCalls()).toHaveLength(0);
    // EXT-182 : le panneau de recherche remplace le bouton « Ajouter une banque européenne »
    await user.type(screen.getByRole("searchbox", { name: "Rechercher une banque" }), "BNP");
    expect(listCalls()).toHaveLength(1);
    await user.click(await screen.findByRole("checkbox", { name: /BNP Paribas/ }));

    await waitFor(() => {
      expect(picked).toHaveBeenLastCalledWith(["EBA-R0MUWSFPU8MPRO8K5P83"]);
    });
  });

  it("dit quand la comparaison ne répond pas", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/supervisory-comparisons": () =>
        jsonResponse(503, { status: 503, detail: "Le Risk Lab ne répond pas." }),
    });
    renderWithQueryClient(
      <MemoryRouter>
        <SupervisoryComparisonCard />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Le Risk Lab ne répond pas.")).toBeVisible();
  });
});
