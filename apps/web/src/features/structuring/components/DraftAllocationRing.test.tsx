import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DraftAllocationRing } from "./DraftAllocationRing";

describe("répartition saisie, sur une échelle fixe de 100 % (EXT-236-R2)", () => {
  it("garde visible ce qui manque pour faire 100 % au lieu de remplir tout l'anneau", () => {
    // Défaut d'EXT-236 : 40 + 30 + 20 = 90 % remplissaient tout le cercle et toute la barre
    render(
      <DraftAllocationRing
        lines={[
          { symbol: "AAPL", percent: "40" },
          { symbol: "MSFT", percent: "30" },
          { symbol: "KO", percent: "20" },
          { symbol: "JNJ", percent: "" },
        ]}
      />,
    );
    const ring = screen.getByRole("img", { name: /^Aperçu de la répartition saisie, sur 100 %/ });
    expect(ring).toHaveTextContent(/90,00\s%/);
    expect(ring).toHaveAccessibleName(/Non réparti : 10,00\s%/);
    expect(screen.getByRole("list", { name: "Légende" })).toHaveTextContent(
      /Non réparti : 10,00\s%/,
    );
  });

  it("ne dessine pas d'anneau au-delà de 100 %, et le dit", () => {
    render(
      <DraftAllocationRing
        lines={[
          { symbol: "AAPL", percent: "70" },
          { symbol: "MSFT", percent: "40" },
        ]}
      />,
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText(/Les parts font 110,00\s%, plus que 100\s%/)).toBeInTheDocument();
  });

  it("à 100 %, aucune part « Non réparti »", () => {
    render(
      <DraftAllocationRing
        lines={[
          { symbol: "AAPL", percent: "60" },
          { symbol: "MSFT", percent: "40" },
        ]}
      />,
    );
    expect(screen.getByRole("list", { name: "Légende" })).not.toHaveTextContent("Non réparti");
  });
});
