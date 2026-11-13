import { screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { FAKE_COURSES } from "@/test/fake-academy";
import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers, overviewHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

/** La suite de la page arrive dans un script à part (ADR-063 D10) : on l'attend. */
async function belowFold() {
  await screen.findByRole("region", { name: "Questions fréquentes" });
}

/**
 * « Réduire les animations » (ADR-063 D6), dans un fichier à part : Motion lit la préférence une
 * fois, au premier usage, pour toute l'application.
 */
describe("page d'accueil, moins d'animations", () => {
  beforeAll(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes("reduce") || query.includes("min-width"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    });
  });

  it("aucun mot découpé, aucune apparition cachée, aucun défilement écouté", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers(),
      ...overviewHandlers(),
      "GET /api/v1/public/academy": () => jsonResponse(200, FAKE_COURSES),
    });
    const { container } = await renderAppAt("/");
    await belowFold();

    expect(screen.getByRole("heading", { level: 1, name: "Floorlight" })).toBeInTheDocument();
    expect(container.querySelectorAll(".d-word")).toHaveLength(0);
    expect(container.querySelectorAll("[data-words]")).toHaveLength(0);
    // Les titres restent entiers, l'italique compris
    const title = screen.getByRole("heading", {
      level: 2,
      name: "Quatre marchés, une seule salle.",
    });
    expect(title.querySelector("em")?.textContent).toBe("une seule salle.");
    // Le registre de l'accueil vaut toujours ; seules les animations s'arrêtent
    expect(document.documentElement).toHaveAttribute("data-home");
    expect(document.documentElement).not.toHaveAttribute("data-choreography");
    const markets = container.querySelector<HTMLElement>("[data-stage='markets']");
    expect(markets?.style.getPropertyValue("--p")).toBe("");
    // La vidéo ne joue pas : son image fixe reste
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector(".d-reveal__video img")).not.toBeNull();
  });
});
