import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Trend } from "@/shared/lib/trend";

import { TrendIcon } from "./TrendIcon";

const TRENDS: Trend[] = ["up", "down", "flat"];

/** La boîte qui porte l'icône, celle que voit la mise en page autour du chiffre. */
function boxOf(trend: Trend, size?: number): HTMLElement {
  const { container } = render(
    <TrendIcon trend={trend} {...(size === undefined ? {} : { size })} />,
  );
  const box = container.firstElementChild;
  if (!(box instanceof HTMLElement)) {
    throw new Error("TrendIcon ne rend aucune boîte");
  }
  return box;
}

describe("TrendIcon", () => {
  it("garde la même boîte en hausse, en baisse et stable", () => {
    // Parcours réel du 08/11/2026 : un cours passé de 0,00 % à +0,01 % changeait le tiret (14 px)
    // en triangle (10 px), et le chiffre voisin descendait de 1 px dans la liste des marchés
    const sizes = TRENDS.map((trend) => {
      const box = boxOf(trend);
      return `${box.style.width} × ${box.style.height}`;
    });

    expect(sizes).toEqual(["14px × 14px", "14px × 14px", "14px × 14px"]);
  });

  it("suit la taille demandée et reste décorative", () => {
    const box = boxOf("down", 20);

    expect(box.style.width).toBe("20px");
    expect(box.style.height).toBe("20px");
    expect(box).toHaveAttribute("aria-hidden", "true");
  });
});
