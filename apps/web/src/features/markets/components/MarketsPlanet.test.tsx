import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakePublicPlaces, fakeQuote, marketHandlers, quoteHandlers } from "@/test/fake-market";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function findPlanet(): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name: "La planète des marchés" });
  const section = heading.closest("section");
  if (section === null) {
    throw new Error("section de la planète introuvable");
  }
  return section;
}

describe("La planète des marchés sur la page Découvrir (EXT-11)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre à un visiteur les villes, leur état et la prochaine ouverture, sans aucun prix", async () => {
    stubPlatform(marketHandlers());
    await renderAppAt("/discover");

    const planet = await findPlanet();
    expect(
      await within(planet).findByRole("img", { name: /2 places de cotation ouvertes sur 3/ }),
    ).toBeInTheDocument();
    // New York est ouverte : elle est détaillée d'office
    expect(within(planet).getByText("New York Stock Exchange")).toBeInTheDocument();
    expect(
      within(planet).getByText("Coca-Cola : variation pour les connectés"),
    ).toBeInTheDocument();
    expect(
      within(planet).getByRole("link", {
        name: "Se connecter pour voir les instruments de ces places",
      }),
    ).toBeInTheDocument();
    expect(normalizeSpaces(planet.textContent)).toContain(
      "À retenir : 2 places sur 3 sont ouvertes en ce moment.",
    );
    expect(await readHint(userEvent.setup(), planet, "À retenir")).toContain(
      "2 places sur 3 sont ouvertes en ce moment ; prochaine ouverture : Paris (Euronext Paris)",
    );
    // Le Forex n'a pas de lieu : il est sous la carte
    expect(within(planet).getByText(/De gré à gré, sans lieu unique/)).toBeInTheDocument();
    expect(
      within(planet).getByText(/Natural Earth, Populated Places 1:10m v5.1.2 — Domaine public/),
    ).toBeInTheDocument();
  });

  it("au clavier, la liste des villes choisit la ville détaillée ; le tableau dit tout sans le dessin", async () => {
    stubPlatform(marketHandlers());
    await renderAppAt("/discover");
    const user = userEvent.setup();
    const planet = await findPlanet();

    // Les villes ouvertes en pastilles ; toutes dans la liste, même fermées (EXT-73)
    const cities = await within(planet).findByRole("group", { name: "Villes de la carte" });
    expect(within(cities).getByRole("button", { name: /^New York/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(cities).queryByRole("button", { name: /^Paris/ })).not.toBeInTheDocument();
    await user.selectOptions(within(cities).getByLabelText("Choisir une ville"), "Paris");
    expect(within(cities).getByRole("button", { name: /^New York/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(within(planet).getByText("Euronext Paris")).toBeInTheDocument();
    expect(within(planet).getByText(/pré-ouverture à/)).toBeInTheDocument();

    await user.click(within(planet).getByRole("button", { name: "Voir les places en tableau" }));
    const table = within(planet).getByRole("table", {
      name: "Places de cotation, leur état et leur heure locale",
    });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getByText("de gré à gré")).toBeInTheDocument();
  });

  it("donne en direct, à un utilisateur connecté, la variation du jour de l'instrument repère", async () => {
    const trader = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
    stubPlatform({
      ...sessionHandlers(trader),
      ...marketHandlers(),
      ...quoteHandlers([fakeQuote({ symbol: "KO", changeRatio: "0.002522" })]),
    });
    await renderAppAt("/discover");

    const planet = await findPlanet();
    await waitFor(() => {
      expect(normalizeSpaces(planet.textContent)).toContain("Coca-Cola :+0,25 %");
    });
    expect(within(planet).getByRole("link", { name: /Voir ses instruments/ })).toHaveAttribute(
      "href",
      "/markets?place=NYSE",
    );
  });

  it("dit ce qui se passe si la carte ne peut pas être lue, et sans aucune place", async () => {
    stubPlatform({
      "GET /api/v1/market/public/places": () =>
        jsonResponse(503, {
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Le moteur de marché ne répond pas.",
        }),
    });
    const { unmount } = await renderAppAt("/discover");
    expect(await screen.findByText("Le moteur de marché ne répond pas.")).toBeInTheDocument();
    unmount();

    stubPlatform({
      "GET /api/v1/market/public/places": () => jsonResponse(200, fakePublicPlaces({ places: [] })),
    });
    await renderAppAt("/discover");
    expect(await screen.findByText("Aucune place de cotation")).toBeInTheDocument();
  });
});
