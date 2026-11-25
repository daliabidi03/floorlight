import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { fakePulse, homeHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

describe("page À propos (EXT-97)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("le projet, les personnes, les technologies, la version ; rien de répété ailleurs", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/about");

    expect(
      await screen.findByRole("heading", { level: 1, name: "À propos de Floorlight" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("main"))
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Le projet", "Les personnes", "Les technologies", "Version"]);
    const people = screen.getByRole("region", { name: "Les personnes" });
    expect(people).toHaveTextContent(
      "Floorlight est construit par Mouhamed Ali ABIDI, avec l'accompagnement de ses deux encadrants, Mme Shema Essaddi et M. Mustapha Trabelsi. C'est le projet intégré d'ESPRIT, option Fintech, 2026-2027.",
    );
    expect(within(people).getAllByRole("listitem")).toHaveLength(3);
    const project = screen.getByRole("region", { name: "Le projet" });
    expect(within(project).getByRole("link", { name: /Le site d'ESPRIT/ })).toHaveAttribute(
      "href",
      "https://esprit.tn",
    );
    // Les sources ont leur page, les licences des bibliothèques aussi (Sources, crédits)
    expect(screen.queryByText("Les sources officielles des données")).not.toBeInTheDocument();
    expect(screen.queryByText(/Licence Apache-2.0/)).not.toBeInTheDocument();
    expect(await screen.findByText("0.1.0")).toBeInTheDocument();
  });

  it("dit comment chaque fusion est vérifiée, sans promettre une intégration continue arrêtée (EXT-241, V-09)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/about");

    const technologies = await screen.findByRole("region", { name: "Les technologies" });
    expect(within(technologies).queryByText("Chaque commit vérifié")).not.toBeInTheDocument();
    expect(
      within(technologies).getByRole("heading", { level: 3, name: "Chaque fusion vérifiée" }),
    ).toBeInTheDocument();
    expect(technologies).toHaveTextContent(
      "L'intégration continue en ligne est suspendue depuis le 05/11/2026 : avant chaque fusion, toute la vérification tourne sur la machine du projet.",
    );
  });

  it("les technologies : l'architecture et le pouls réel, une mesure absente n'est jamais zéro", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers({
        "GET /api/v1/market/public/pulse": () => jsonResponse(200, fakePulse()),
      }),
    });
    await renderAppAt("/about");

    const technologies = await screen.findByRole("region", { name: "Les technologies" });
    expect(await within(technologies).findByText("9,5")).toBeInTheDocument();
    expect(within(technologies).getByText("78 ms")).toBeInTheDocument();
    expect(within(technologies).getByText("pas encore mesuré")).toBeInTheDocument();
    const services = within(technologies).getByRole("list", { name: "État des services" });
    expect(within(services).getByText("risk-lab").parentElement).toHaveTextContent("hors ligne");
    expect(
      within(technologies).getByRole("link", { name: "Le design system de l'interface" }),
    ).toHaveAttribute("href", "/design");
  });
});
