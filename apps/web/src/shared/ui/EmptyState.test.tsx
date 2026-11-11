import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ARCHIVE_IMAGES } from "@/shared/lib/archive-images";

import { EmptyState } from "./EmptyState";

describe("état vide (EXT-64)", () => {
  it("montre une petite image réelle plutôt qu'une icône décorative", () => {
    const { container } = render(
      <EmptyState title="Aucun ordre" description="Passez votre premier ordre depuis Trader." />,
    );

    const image = screen.getByRole("img", { name: ARCHIVE_IMAGES.registre.alt });
    expect(image).toHaveAttribute("src", "/images/archives/registre-192.webp");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(container.querySelector("svg")).toBeNull();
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
