import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

describe("Horloge de séance : état des marchés (docs/02 §4)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("résume les places ouvertes et détaille chacune dans le fuseau de l'utilisateur", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Marchés : 2/3 ouverts" }));

    expect(screen.getByText("Euronext Paris")).toBeInTheDocument();
    // Pré-ouverture d'Euronext à 06:15 UTC = 07:15 à Tunis.
    expect(screen.getByText("Pré-ouverture le 28/10/2026 07:15")).toBeInTheDocument();
    expect(
      screen.getByText(/Heures affichées dans votre fuseau : Africa\/Tunis/),
    ).toBeInTheDocument();
  });

  it("le dit clairement quand le moteur de marché ne répond pas", async () => {
    stubPlatform(sessionHandlers(TRADER));
    await renderAppAt("/dashboard");

    expect(
      await screen.findByRole("button", { name: "Marchés : état indisponible" }),
    ).toBeInTheDocument();
  });
});
