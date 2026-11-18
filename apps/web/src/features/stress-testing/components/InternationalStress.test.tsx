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

import { EuropeanBankPicker } from "./EuropeanBankPicker";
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
  },
];

function PickerHarness({ onPicked }: { onPicked: (codes: string[]) => void }) {
  const [codes, setCodes] = useState<string[]>([]);
  return (
    <EuropeanBankPicker
      values={codes}
      room={6}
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
    await user.click(screen.getByRole("button", { name: "Ajouter une banque européenne" }));
    const field = await screen.findByRole("combobox", { name: "Banques européennes" });
    expect(listCalls()).toHaveLength(1);
    await user.type(field, "BNP");
    await user.click(await screen.findByRole("option", { name: /BNP Paribas/ }));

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
