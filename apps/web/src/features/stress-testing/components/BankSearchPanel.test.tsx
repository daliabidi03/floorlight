import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { BankSearchPanel } from "./BankSearchPanel";

const BIAT: BankSummaryResponse = {
  code: "TN-BIAT",
  name: "BIAT",
  bankType: "CONVENTIONAL",
  origin: "REPORTED",
  totalAssets: 24_310,
  baseYear: 2024,
  indicators: [{ code: "SOLVENCY_RATIO", label: "Ratio de solvabilité", value: 0.1342 }],
  isListed: true,
  country: "TN",
  currency: "TND",
  authority: "CMF",
  sourceUrl: "https://www.cmf.tn/sites/default/files/pdfs/emetteurs/biat_efd311224.pdf",
  solvencyOrigin: "REPORTED",
};
const ATB: BankSummaryResponse = {
  ...BIAT,
  code: "TN-ATB",
  name: "ATB",
  totalAssets: 8_400,
  solvencyOrigin: "ESTIMATED",
};

function spaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("panneau de recherche des banques (EXT-182)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne pour chaque banque son pays, son type, son bilan, sa solvabilité, sa date et sa source", () => {
    stubPlatform({});
    renderWithQueryClient(
      <BankSearchPanel
        banks={[BIAT, ATB]}
        values={["TN-BIAT"]}
        onChange={vi.fn()}
        maxBanks={8}
        recent={[]}
      />,
    );

    const row = screen.getByRole("row", { name: /BIAT/ });
    expect(within(row).getByRole("checkbox", { name: "BIAT" })).toBeChecked();
    expect(spaces(row.textContent)).toContain("24 310 MDT");
    expect(spaces(row.textContent)).toContain("13,4 %");
    expect(row).toHaveTextContent("31/12/2024");
    expect(within(row).getByRole("link", { name: /Source de BIAT : CMF/ })).toHaveAttribute(
      "href",
      BIAT.sourceUrl,
    );
    expect(within(row).getByText("Publié")).toBeVisible();
    // Un ratio de départ non publié est dit « Estimé », jamais présenté comme publié
    expect(within(screen.getByRole("row", { name: /ATB/ })).getByText("Estimé")).toBeVisible();
  });

  it("montre une banque exclue avec sa raison, sans case à cocher", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/international-banks": () => jsonResponse(200, []),
      "GET /api/v1/risk-lab/untested-banks": () =>
        jsonResponse(200, [
          {
            code: "TN-BTE",
            name: "BTE",
            fullName: "Banque de Tunisie et des Emirats",
            reason: "Solvabilité publiée négative (−0,29 %) : un stress test n'a pas de sens.",
            figures: [],
            source: { name: "BTE", url: "https://www.cmf.tn/", licence: "Publication légale" },
          },
        ]),
    });
    renderWithQueryClient(
      <BankSearchPanel banks={[BIAT]} values={[]} onChange={vi.fn()} maxBanks={8} recent={[]} />,
    );

    await user.type(screen.getByRole("searchbox", { name: "Rechercher une banque" }), "b");
    const untested = await screen.findByRole("list", { name: "Cotées, non testées" });
    expect(untested).toHaveTextContent("BTE");
    expect(untested).toHaveTextContent("Non testée");
    expect(within(untested).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("dit quand aucune banque ne répond, et rend tous les filtres d'un clic", async () => {
    const user = userEvent.setup();
    stubPlatform({ "GET /api/v1/risk-lab/international-banks": () => jsonResponse(200, []) });
    renderWithQueryClient(
      <BankSearchPanel banks={[BIAT]} values={[]} onChange={vi.fn()} maxBanks={8} recent={[]} />,
    );

    await user.type(screen.getByRole("searchbox", { name: "Rechercher une banque" }), "zzz");
    expect(screen.getByText("Aucune banque ne répond à ces critères.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Effacer les filtres" }));
    expect(screen.getByRole("checkbox", { name: "BIAT" })).toBeVisible();
  });
});
