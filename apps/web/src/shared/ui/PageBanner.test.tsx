import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PageHeader } from "./PageHeader";

/** La largeur de l'en-tête, que jsdom ne calcule pas. */
function headerWidth(width: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width } as DOMRect);
}

function headerAt(path: string, theme: "dark" | "light") {
  document.documentElement.dataset.theme = theme;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PageHeader title="Tableau de bord" actions={<button type="button">Agir</button>} />
    </MemoryRouter>,
  );
}

describe("bandeau de page (EXT-108)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset.theme;
  });

  it("montre l'image de la page à droite d'un en-tête large, dans l'application", () => {
    headerWidth(1000);
    const { container } = headerAt("/dashboard", "dark");

    const banner = container.querySelector("[data-page-banner] img");
    expect(banner).toHaveAttribute("src", "/images/archives/parquet-new-york-1963-720.webp");
    expect(banner).toHaveAttribute("alt");
    // Les actions restent dans l'en-tête, avec le bandeau
    expect(screen.getByRole("button", { name: "Agir" })).toBeInTheDocument();
  });

  it("rien dans un en-tête étroit (Trader, téléphone), ni dans la partie publique, ni sans image", () => {
    headerWidth(560);
    expect(headerAt("/trade", "dark").container.querySelector("[data-page-banner]")).toBeNull();
    vi.restoreAllMocks();

    headerWidth(1000);
    expect(headerAt("/sources", "light").container.querySelector("[data-page-banner]")).toBeNull();
    expect(
      headerAt("/adresse-inconnue", "dark").container.querySelector("[data-page-banner]"),
    ).toBeNull();
  });
});
