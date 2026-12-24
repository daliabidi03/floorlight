import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { PlaceRegistryPanel } from "./PlaceRegistryPanel";

const PLACES = [
  {
    mic: "XPAR",
    name: "Euronext Paris",
    countryCode: "FR",
    city: "Paris",
    marketCode: "EURONEXT_PARIS",
    indexSymbol: "FCHI",
    hasData: true,
  },
  {
    mic: "XAMM",
    name: "Amman Stock Exchange",
    countryCode: "JO",
    city: "Amman",
    marketCode: null,
    indexSymbol: null,
    hasData: false,
  },
];

describe("registre des places dans l'administration (EXT-66)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("garde toutes les places et dit lesquelles paraissent au public", async () => {
    stubPlatform({
      "GET /api/v1/market/admin/place-registry": () => jsonResponse(200, PLACES),
    });
    renderWithQueryClient(<PlaceRegistryPanel />);

    expect(await screen.findByText("2 places au registre, dont 1 au public.")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Registre des places" });
    expect(within(table).getByText("Amman Stock Exchange").closest("tr")).toHaveTextContent(
      /Horaires non connus.*Non$/,
    );
    expect(within(table).getByText("Euronext Paris").closest("tr")).toHaveTextContent("Oui");
  });
});
