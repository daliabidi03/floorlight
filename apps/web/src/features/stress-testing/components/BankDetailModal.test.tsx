import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BankDetailResponse, BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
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
  country: "Tunisie",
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

describe("la fiche d'une banque cotée (EXT-171)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit pour chaque chiffre s'il est lu, avec sa page, ou estimé, avec sa méthode", async () => {
    const user = userEvent.setup();
    stubPlatform({
      "GET /api/v1/risk-lab/banks/TN-STB": () => jsonResponse(200, DETAIL),
    });
    renderWithQueryClient(<BankDetailModal bank={SUMMARY} />);

    await user.click(screen.getByRole("button", { name: "STB" }));
    const dialog = await screen.findByRole("dialog", { name: "STB" });
    expect(await within(dialog).findByText("Société Tunisienne de Banque")).toBeVisible();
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
});
