import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { IslamicComparableResponse } from "@/shared/lib/api/generated/risk-lab";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { IslamicComparables } from "./IslamicComparables";

const DIB: IslamicComparableResponse = {
  code: "AE-DIB",
  name: "Dubai Islamic Bank",
  country: "AE",
  currency: "AED",
  authority: "DFM",
  sourceName: "Dubai Islamic Bank, états financiers consolidés audités au 31/12/2024",
  sourceUrl: "https://feeds.dfm.ae/documents/2025/Feb/11/dib.pdf",
  isStressed: false,
  returnOnEquity: 0.1545,
  financingShare: 0.6163,
  figures: [
    {
      code: "TOTAL_ASSETS",
      label: "Total des actifs",
      value: 344_686.818,
      unit: "M AED",
      page: 7,
      origin: "REPORTED",
      note: "",
    },
    {
      code: "SOLVENCY_RATIO",
      label: "Ratio de solvabilité",
      value: 18.3,
      unit: "%",
      page: 95,
      origin: "REPORTED",
      note: "",
    },
  ],
};

function spaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("banques islamiques comparables (EXT-185)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne chaque chiffre publié avec sa page, et dit qu'une banque du Golfe n'est qu'un repère", async () => {
    stubPlatform({ "GET /api/v1/risk-lab/islamic-comparables": () => jsonResponse(200, [DIB]) });
    renderWithQueryClient(<IslamicComparables />);

    const row = await screen.findByRole("row", { name: /Dubai Islamic Bank/ });
    expect(spaces(row.textContent)).toContain("344 687 M AED");
    expect(spaces(row.textContent)).toContain("18,3 %");
    expect(row).toHaveTextContent("p. 95");
    expect(row).toHaveTextContent("Repère seulement");
    expect(
      within(row).getByRole("link", { name: /Dubai Islamic Bank, états financiers/ }),
    ).toHaveAttribute("href", DIB.sourceUrl);
  });

  it("dit quand le service ne répond pas", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/islamic-comparables": () =>
        jsonResponse(503, { status: 503, detail: "Le Risk Lab ne répond pas." }),
    });
    renderWithQueryClient(<IslamicComparables />);

    expect(await screen.findByText("Le Risk Lab ne répond pas.")).toBeVisible();
  });
});
