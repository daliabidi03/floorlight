import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { RangeField } from "./RangeField";

function Volatility() {
  const [value, setValue] = useState(20);
  return (
    <RangeField
      label="Volatilité annuelle"
      value={value}
      min={5}
      max={80}
      step={1}
      onChange={setValue}
      valueText={`${String(value)} %`}
      description="L'agitation du prix sur un an."
    />
  );
}

describe("curseur", () => {
  it("annonce sa valeur en mots, l'écrit à côté et suit le clavier", () => {
    render(<Volatility />);

    const slider = screen.getByRole("slider", { name: "Volatilité annuelle" });
    expect(slider).toHaveAccessibleDescription("L'agitation du prix sur un an.");
    expect(slider).toHaveAttribute("aria-valuetext", "20 %");

    fireEvent.change(slider, { target: { value: "35" } });

    expect(slider).toHaveAttribute("aria-valuetext", "35 %");
    expect(screen.getByRole("status")).toHaveTextContent("35 %");
  });
});
