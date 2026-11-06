import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { BankDetailResponse, BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { fakeAccount, type FakeHandler, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ["stress_test:run"] });
const INDICATORS: BankSummaryResponse["indicators"] = [
  { code: "SOLVENCY_RATIO", label: "Ratio de solvabilité", value: 0.134 },
  { code: "NPL_RATIO", label: "Financements non performants", value: 0.067 },
  { code: "COST_OF_RISK", label: "Coût du risque", value: 0.0104 },
  { code: "ROA", label: "ROA", value: 0.0101 },
  { code: "ROE", label: "ROE", value: 0.112 },
  { code: "NET_MARGIN", label: "Marge nette de financement", value: 0.0368 },
  { code: "LIQUIDITY_RATIO", label: "Actifs liquides sur dépôts", value: 0.126 },
];
const ISLAMIC: BankSummaryResponse = {
  code: "ISLAMIC-SECTOR",
  name: "Banques islamiques tunisiennes (3)",
  bankType: "ISLAMIC",
  origin: "REPORTED",
  totalAssets: 12378.07,
  indicators: INDICATORS,
};
const FICTIONAL: BankSummaryResponse = {
  ...ISLAMIC,
  code: "ISLAMIC-A",
  name: "Banque islamique A",
  origin: "SYNTHETIC",
};
const CONVENTIONAL: BankSummaryResponse = {
  ...ISLAMIC,
  code: "CONVENTIONAL-SECTOR",
  name: "Banques conventionnelles tunisiennes (19)",
  bankType: "CONVENTIONAL",
  origin: "COMPUTED",
};
const DETAIL: BankDetailResponse = {
  ...ISLAMIC,
  balance: [{ label: "Financements", amount: 9068 }],
  assumptions: ["Fonds propres déduits du résultat net et du ROE publiés."],
  reported: [
    {
      year: 2024,
      label: "Ratio de solvabilité",
      value: 13.4,
      unit: "%",
      table: "Tableau 39",
      page: 59,
    },
  ],
  source: {
    name: "Banque centrale de Tunisie",
    url: "https://www.bct.gov.tn/rapport.pdf",
    licence: "Usage personnel, source citée",
  },
};

function stubBanks(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ANALYST),
    "GET /api/v1/risk-lab/banks": () => jsonResponse(200, [CONVENTIONAL, ISLAMIC, FICTIONAL]),
    "GET /api/v1/risk-lab/banks/ISLAMIC-SECTOR": () => jsonResponse(200, DETAIL),
    ...handlers,
  });
}

describe("Stress testing : le panel de banques (ST-BNK-01)", () => {
  it("sépare les deux types de banques, et dit d'où viennent les chiffres", async () => {
    stubBanks();
    await renderAppAt("/stress-testing");

    const islamic = await screen.findByRole("table", { name: "Banques islamiques du panel" });
    expect(within(islamic).getByRole("row", { name: /islamique A/ })).toHaveTextContent("Synth");
    expect(islamic).toHaveTextContent(/13,4\s%/);
    expect(islamic).toHaveTextContent("Non performants");
    expect(
      screen.getByRole("table", { name: "Banques conventionnelles du panel" }),
    ).toHaveTextContent("Créances classées");
  });

  it("ouvre une banque : bilan, hypothèses, tableau et page du rapport", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");

    await user.click(
      await screen.findByRole("button", { name: "Banques islamiques tunisiennes (3)" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/9\s068 MDT/)).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Fonds propres déduits");
    await user.click(within(dialog).getByRole("button", { name: "Ce que publie la BCT" }));
    expect(await within(dialog).findByText("Tableau 39, page 59")).toBeInTheDocument();
    expect(within(dialog).getByRole("link")).toHaveAttribute(
      "href",
      "https://www.bct.gov.tn/rapport.pdf",
    );
  });

  it("propose de réessayer quand le service ne répond pas", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/banks": () =>
        jsonResponse(503, { title: "Indisponible", detail: "risk-lab ne répond pas." }),
    });
    await renderAppAt("/stress-testing");

    expect(await screen.findByText("risk-lab ne répond pas.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
