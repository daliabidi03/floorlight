import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { simulatePhoneScreen } from "@/test/screen-size";

import { PageHeader } from "./PageHeader";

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

  it("montre l'image de la page à droite de l'en-tête, dans l'application, sur grand écran", () => {
    const { container } = headerAt("/dashboard", "dark");

    const banner = container.querySelector("[data-page-banner] img");
    expect(banner).toHaveAttribute("src", "/images/archives/parquet-new-york-1963-720.webp");
    expect(banner).toHaveAttribute("alt");
    // Les actions restent dans l'en-tête, avec le bandeau
    expect(screen.getByRole("button", { name: "Agir" })).toBeInTheDocument();
  });

  it("rien sur un téléphone, ni dans la partie publique, ni pour une adresse sans image", () => {
    simulatePhoneScreen();
    expect(headerAt("/dashboard", "dark").container.querySelector("[data-page-banner]")).toBeNull();
    vi.restoreAllMocks();

    expect(headerAt("/sources", "light").container.querySelector("[data-page-banner]")).toBeNull();
    expect(
      headerAt("/adresse-inconnue", "dark").container.querySelector("[data-page-banner]"),
    ).toBeNull();
  });
});
