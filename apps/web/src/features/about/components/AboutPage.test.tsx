import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { FAKE_OFFICIAL_SOURCES, homeHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

describe("page À propos (B2)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit ce qu'est Floorlight, pour qui, son nom, sa mission, ses valeurs et son auteur", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/about");

    expect(
      await screen.findByRole("heading", { level: 1, name: "À propos de Floorlight" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("main"))
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "Pour qui ?",
      "Pourquoi « Floorlight » ?",
      "Notre mission",
      "Nos valeurs",
      "Qui l'a construit ?",
      "Les sources officielles des données",
      "Version",
    ]);
    const values = screen.getByRole("region", { name: "Nos valeurs" });
    expect(
      within(values)
        .getAllByRole("listitem")
        .map((value) => value.querySelector("p")?.textContent),
    ).toEqual(["Apprendre", "Transparence", "Données réelles et sourcées", "Ancrage tunisien"]);
    expect(screen.getByRole("region", { name: "Qui l'a construit ?" })).toHaveTextContent(
      "Floorlight est construit par Mouhamed Ali ABIDI, avec l'accompagnement de ses deux encadrants, Mme Shema Essaddi et M. Mustapha Trabelsi. C'est le projet intégré d'ESPRIT, option Fintech, 2026-2027.",
    );
    // La technique est au chapitre « Sous le capot », plus sur cette page
    expect(screen.getByRole("link", { name: "Comment c'est construit" })).toHaveAttribute(
      "href",
      "/discover/trading-floor#sous-le-capot",
    );
    expect(screen.queryByText(/Licence Apache-2.0/)).not.toBeInTheDocument();
  });

  it("cite chaque source officielle avec son lien, et la version de la plateforme", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/about");

    const sources = await screen.findByRole("region", {
      name: "Les sources officielles des données",
    });
    const [first] = FAKE_OFFICIAL_SOURCES;
    const link = await within(sources).findByRole("link", { name: new RegExp(first?.name ?? "") });
    expect(link).toHaveAttribute("href", first?.url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(within(sources).getAllByRole("link")).toHaveLength(FAKE_OFFICIAL_SOURCES.length);
    // Plus que le pied de page : les conditions d'utilisation de chaque source
    expect(within(sources).getByText(first?.licence ?? "")).toBeInTheDocument();
    expect(await screen.findByText("0.1.0")).toBeInTheDocument();
  });

  it("explique une liste de sources illisible et propose de réessayer", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers({
        "GET /api/v1/market/public/sources": () =>
          jsonResponse(503, { status: 503, code: "SERVICE_UNAVAILABLE", detail: "indisponible" }),
      }),
    });
    await renderAppAt("/about");

    const sources = await screen.findByRole("region", {
      name: "Les sources officielles des données",
    });
    expect(
      await within(sources).findByText(
        "La liste des sources n'a pas pu être lue ; chaque écran cite toujours les siennes.",
      ),
    ).toBeInTheDocument();
    expect(within(sources).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
