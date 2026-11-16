import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ARCHIVE_IMAGES } from "@/shared/lib/archive-images";

import { EmptyState } from "./EmptyState";

describe("état vide (EXT-64)", () => {
  it("montre une petite image réelle plutôt qu'une icône décorative", () => {
    // Une adresse sans image de page : un registre ouvert
    window.history.pushState({}, "", "/adresse-sans-image");
    const { container } = render(
      <EmptyState title="Aucun ordre" description="Passez votre premier ordre depuis Trader." />,
    );

    const image = screen.getByRole("img", { name: ARCHIVE_IMAGES.registre.alt });
    expect(image).toHaveAttribute("src", "/images/archives/registre-192.webp");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(container.querySelector("svg")).toBeNull();
    window.history.pushState({}, "", "/");
  });

  it("prend par défaut l'image de la page ouverte (EXT-108)", () => {
    window.history.pushState({}, "", "/notifications");
    render(<EmptyState title="Aucune notification" description="Elles arriveront ici." />);

    expect(screen.getByRole("img", { name: ARCHIVE_IMAGES.telescripteur.alt })).toHaveAttribute(
      "src",
      "/images/archives/telescripteur-192.webp",
    );
    window.history.pushState({}, "", "/");
  });

  it("prend l'image choisie pour son sujet, même en version compacte", () => {
    render(
      <EmptyState
        title="Aucun stress test"
        description="Lancez-en un depuis Stress testing."
        image="chambre-forte-1967"
        isCompact
      />,
    );

    expect(
      screen.getByRole("img", { name: ARCHIVE_IMAGES["chambre-forte-1967"].alt }),
    ).toHaveAttribute("width", "40");
  });
});
