import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeQuote } from "@/test/fake-market";

import { PriceChange } from "./PriceChange";

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").trim();
}

describe("variation d'un cours", () => {
  it("une variation qui s'arrondit à 0,00 % n'a ni flèche ni couleur de baisse", () => {
    const { container } = render(<PriceChange quote={fakeQuote({ changeRatio: "-0.00001" })} />);

    expect(normalized(container.textContent)).toBe("0,00 %");
    expect(container.firstElementChild).toHaveClass("text-text-muted");
    expect(container.firstElementChild).not.toHaveClass("text-loss-text");
  });

  it("une baisse visible garde sa flèche, son signe et sa couleur", () => {
    const { container } = render(<PriceChange quote={fakeQuote({ changeRatio: "-0.0116" })} />);

    expect(normalized(container.textContent)).toContain("-1,16 %");
    expect(container.firstElementChild).toHaveClass("text-loss-text");
  });
});
