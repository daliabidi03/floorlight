import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

describe("pastille de séance : heure, marchés et mode des données (docs/02 §4, EXT-132)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("réunit les places ouvertes et l'heure dans une seule commande, la provenance à côté", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/dashboard");

    const clock = await screen.findByRole("group", { name: "Horloge de séance" });
    const pill = await within(clock).findByRole("button", { name: /2\/3 marchés ouverts/ });
    // Une seule commande dans l'horloge : le badge de provenance n'est pas un bouton (image 5)
    expect(within(clock).getAllByRole("button")).toHaveLength(1);
    expect(await within(clock).findByText("Simulé")).toBeInTheDocument();
    expect(within(pill).queryByText("Simulé")).not.toBeInTheDocument();
    // jsdom n'applique pas les classes d'écran : l'heure longue et l'heure courte y sont toutes deux lues
    expect(pill).toHaveAccessibleName(/^2\/3 marchés ouverts, \d{2}:\d{2}.*$/);
  });

  it("détaille les places, ouvertes d'abord, et le mode des données dans le fuseau de l'utilisateur", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /2\/3 marchés ouverts/ }));

    const panel = screen.getByRole("dialog", { name: "Séance et marchés" });
    expect(within(panel).getByText("Euronext Paris")).toBeInTheDocument();
    // Pré-ouverture d'Euronext à 06:15 UTC = 07:15 à Tunis.
    expect(within(panel).getByText("Pré-ouverture le 28/10/2026 07:15")).toBeInTheDocument();
    expect(
      within(panel).getByText(/Heures affichées dans votre fuseau : Africa\/Tunis/),
    ).toBeInTheDocument();
    expect(within(panel).getByText("Prix simulés par le moteur de marché.")).toBeInTheDocument();
    // Les places en séance passent avant les autres
    const names = within(panel)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    const firstClosed = names.findIndex((name) => !name.includes("En séance"));
    expect(names.slice(firstClosed).every((name) => !name.includes("En séance"))).toBe(true);
    expect(within(panel).getByRole("link", { name: "Toutes les places du monde" })).toHaveAttribute(
      "href",
      "/markets/places",
    );
  });

  it("le dit clairement quand le moteur de marché ne répond pas", async () => {
    stubPlatform(sessionHandlers(TRADER));
    await renderAppAt("/dashboard");

    expect(
      await screen.findByRole("button", { name: /marchés : état indisponible/ }),
    ).toBeInTheDocument();
  });
});
