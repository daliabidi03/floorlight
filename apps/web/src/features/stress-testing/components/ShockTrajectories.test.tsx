import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShockTrajectories } from "./ShockTrajectories";

const SPACE = /\s/g;

describe("les trajectoires d'un scénario (EXT-169)", () => {
  it("écrit chaque année avec l'unité de sa variable et marque les variables déduites", () => {
    render(
      <ShockTrajectories
        label="Chocs de « Crédit tourisme »"
        years={[2026, 2027, 2028]}
        derived={["GDP_GROWTH"]}
        shocks={[
          { variable: "TOURISM", label: "Tourisme", unit: "%", values: [-40, -40, -20] },
          {
            variable: "GDP_GROWTH",
            label: "Croissance du PIB",
            unit: "points",
            values: [-4.6, 0, 2.3],
          },
        ]}
      />,
    );

    const [tourism, growth] = within(
      screen.getByRole("list", { name: "Chocs de « Crédit tourisme »" }),
    ).getAllByRole("listitem");
    const texts = (item: HTMLElement | undefined) =>
      within(item ?? document.body)
        .getAllByRole("definition")
        .map((cell) => cell.textContent.replace(SPACE, " "));
    expect(texts(tourism)).toEqual(["-40 %", "-40 %", "-20 %"]);
    expect(texts(growth)).toEqual(["-4,6 pt", "0,0 pt", "+2,3 pt"]);
    expect(within(growth ?? document.body).getByText("Déduite")).toBeVisible();
    expect(within(tourism ?? document.body).queryByText("Déduite")).toBeNull();
  });
});
