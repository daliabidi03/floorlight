import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { UntestedBanks } from "./UntestedBanks";

const UNTESTED = "GET /api/v1/risk-lab/untested-banks";

const BTE = {
  code: "TN-BTE",
  name: "BTE",
  fullName: "Banque de Tunisie et des Emirats",
  reason: "Son ratio de solvabilité est de −0,29 %, pour un minimum de 10 %.",
  figures: [
    {
      label: "Ratio de solvabilité",
      value: -0.29,
      unit: "%",
      origin: "REPORTED",
      pages: [43],
      method: "minimum réglementaire : 10 %",
    },
    {
      label: "Capitaux propres",
      value: 38.903,
      unit: "MDT",
      origin: "REPORTED",
      pages: [1],
      method: "",
    },
  ],
  source: {
    name: "BTE, États financiers au 31 décembre 2024 (avis des sociétés, CMF)",
    url: "https://www.cmf.tn/sites/default/files/pdfs/emetteurs/informations/rapports-societes/bte_efd311224.pdf",
    licence: "Publication légale des sociétés cotées",
    retrieved: "2026-11-18",
  },
};

describe("banques cotées non testées (EXT-171)", () => {
  it("montre la raison, chaque chiffre lu avec sa page, et la source", async () => {
    stubPlatform({ [UNTESTED]: () => jsonResponse(200, [BTE]) });

    renderWithQueryClient(<UntestedBanks />);

    const bank = await screen.findByRole("article", { name: "Banque de Tunisie et des Emirats" });
    expect(within(bank).getByText(/minimum de 10 %/)).toBeVisible();
    expect(within(bank).getByText("Ratio de solvabilité").parentElement).toHaveTextContent(
      /[−-]0,29\s%.*Lu, p\. 43/,
    );
    expect(within(bank).getByText("Capitaux propres").parentElement).toHaveTextContent(
      /39\sMDT.*Lu, p\. 1/,
    );
    expect(within(bank).getByRole("link", { name: /BTE, États financiers/ })).toHaveAttribute(
      "href",
      expect.stringContaining("bte_efd311224.pdf"),
    );
  });

  it("ne montre rien quand toutes les banques cotées sont testées", async () => {
    stubPlatform({ [UNTESTED]: () => jsonResponse(200, []) });

    const { container } = renderWithQueryClient(<UntestedBanks />);

    await screen.findByText((_, element) => element === container);
    expect(screen.queryByRole("heading", { name: "Cotées, non testées" })).toBeNull();
  });

  it("dit quand le service ne répond pas", async () => {
    stubPlatform({
      [UNTESTED]: () =>
        jsonResponse(503, { detail: "Risk Lab momentanément indisponible", status: 503 }),
    });

    renderWithQueryClient(<UntestedBanks />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Risk Lab momentanément indisponible",
    );
  });
});
