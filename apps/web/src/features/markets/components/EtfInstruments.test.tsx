import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeInstrumentDetail, marketHandlers } from "@/test/fake-market";
import { renderAppAt, renderWithQueryClient } from "@/test/render";

import { InstrumentTermsCard } from "./InstrumentTermsCard";

describe("ETF (EXT-244)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("la fiche dit l'indice suivi et l'émetteur", () => {
    renderWithQueryClient(
      <InstrumentTermsCard
        instrument={fakeInstrumentDetail({
          symbol: "SXR8",
          assetClass: "EQUITY",
          isEtf: true,
          equity: null,
          currencyPair: null,
          fund: { issuer: "iShares (BlackRock)", trackedIndex: "S&P 500" },
        })}
      />,
    );
    expect(screen.getByText("ETF : fonds coté qui suit un indice")).toBeInTheDocument();
    expect(screen.getByText("S&P 500")).toBeInTheDocument();
    expect(screen.getByText("iShares (BlackRock)")).toBeInTheDocument();
  });

  it("« Voir les ETF » les cherche dans le catalogue", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS })),
      ...marketHandlers(),
    });
    await renderAppAt("/markets");
    await userEvent.click(await screen.findByRole("button", { name: "Voir les ETF" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Rechercher un instrument")).toHaveValue("ETF");
    });
  });
});
