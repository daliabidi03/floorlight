import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChangeValue } from "./ChangeValue";

describe("ChangeValue : une variation signée, jamais la couleur seule (NFR-02)", () => {
  it("écrit le signe, le sens pour les lecteurs d'écran et la couleur du texte", () => {
    const { container } = render(<ChangeValue ratio={0.024} />);

    expect(container.textContent.replace(/[\u00a0\u202f]/g, " ")).toBe("en hausse de +2,40 %");
    expect(container.firstElementChild).toHaveClass("text-gain-text");
  });

  it("une baisse est rouge et dite « en baisse de »", () => {
    render(<ChangeValue ratio={-0.031} fractionDigits={1} />);

    expect(screen.getByText("en baisse de").parentElement).toHaveClass("text-loss-text");
  });

  it("un écart déjà écrit (taux) suit le sens donné ; aucune valeur s'écrit « — »", () => {
    const { rerender } = render(<ChangeValue ratio={null} text="+0,05 pt" direction={0.05} />);
    expect(screen.getByText("+0,05 pt")).toBeInTheDocument();

    rerender(<ChangeValue ratio={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
