import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CardRow } from "./CardRow";

function cards(count: number) {
  return Array.from({ length: count }, (_, index) => <li key={index}>Carte {index + 1}</li>);
}

/** Largeurs de la rangée : jsdom ne mesure rien, elles sont données ici. */
function widths(scrollWidth: number, clientWidth: number) {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(scrollWidth);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(clientWidth);
}

describe("rangée de cartes défilante (EXT-68)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("quand toutes les cartes tiennent, les flèches sont désactivées et effacées", () => {
    widths(600, 900);
    render(<CardRow label="Instruments suivis">{cards(3)}</CardRow>);

    const previous = screen.getByRole("button", { name: /Cartes précédentes/, hidden: true });
    const next = screen.getByRole("button", { name: /Cartes suivantes/, hidden: true });
    expect(previous).toBeDisabled();
    expect(next).toBeDisabled();
    expect(next.parentElement).toHaveClass("invisible");
  });

  it("quand des cartes sont cachées à droite, seule la flèche « suivantes » sert", () => {
    widths(1800, 900);
    render(<CardRow label="Instruments suivis">{cards(8)}</CardRow>);

    expect(screen.getByRole("button", { name: /Cartes précédentes/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Cartes suivantes/ })).toBeEnabled();
    expect(screen.getByRole("list", { name: "Instruments suivis" })).toBeInTheDocument();
  });
});
