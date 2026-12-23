import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InstrumentLogo } from "./InstrumentLogo";

describe("petite image d'un instrument (EXT-65)", () => {
  it("montre l'image servie par Floorlight, à la taille réservée", () => {
    const { container } = render(
      <InstrumentLogo
        logoUrl="/api/v1/market/public/logos/KO"
        name="Coca-Cola"
        symbol="KO"
        size="row"
      />,
    );

    const image = container.querySelector("img");
    expect(image).toHaveAttribute("src", "/api/v1/market/public/logos/KO");
    expect(image).toHaveAttribute("width", "24");
    expect(image).toHaveAttribute("loading", "lazy");
  });

  it("sans image, un monogramme ; jamais un vide, même si l'image ne se charge pas", () => {
    const { container, rerender } = render(
      <InstrumentLogo logoUrl={null} name="Société Tunisienne de Verreries" symbol="SOTUV" />,
    );
    expect(container).toHaveTextContent("ST");
    expect(container.querySelector("img")).toBeNull();

    rerender(
      <InstrumentLogo logoUrl="/api/v1/market/public/logos/KO" name="Coca-Cola" symbol="KO" />,
    );
    const image = container.querySelector("img");
    expect(image).not.toBeNull();
    if (image !== null) {
      fireEvent.error(image);
    }
    expect(container).toHaveTextContent("CC");

    rerender(
      <InstrumentLogo logoUrl="/api/v1/market/public/logos/AAPL" name="Apple" symbol="AAPL" />,
    );
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "/api/v1/market/public/logos/AAPL",
    );
  });
});
