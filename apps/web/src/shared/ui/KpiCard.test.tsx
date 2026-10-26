import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { KpiCard } from "./KpiCard";

function changeLine(): HTMLElement {
  const percent = screen.getByText(/%$/);
  const line = percent.closest("p");
  if (line === null) {
    throw new Error("Ligne de variation introuvable");
  }
  return line;
}

describe("KpiCard", () => {
  it("affiche une hausse avec signe, flèche, couleur de gain et texte pour lecteur d'écran", () => {
    render(<KpiCard label="Valeur" value="1 000,00 USD" change={0.024} period="sur 1 mois" />);

    expect(changeLine()).toHaveClass("text-gain-text");
    expect(changeLine()).toHaveTextContent(/hausse de\s*\+2,4\s%\s*sur 1 mois/);
  });

  it("affiche une baisse avec la couleur de perte : la couleur n'est jamais le seul signal", () => {
    render(<KpiCard label="P&L" value="-50,00 EUR" change={-0.031} />);

    expect(changeLine()).toHaveClass("text-loss-text");
    expect(changeLine()).toHaveTextContent(/baisse de\s*-3,1\s%/);
  });

  it("affiche une variation nulle comme stable, sans couleur de gain ni de perte", () => {
    render(<KpiCard label="Liquidités" value="0,00 TND" change={0} />);

    expect(changeLine()).toHaveClass("text-text-muted");
    expect(changeLine()).toHaveTextContent(/stable/);
  });

  it("n'affiche pas de ligne de variation quand il n'y en a pas", () => {
    render(<KpiCard label="VaR 95 % à 1 jour" value="1 840,00 USD" />);

    expect(screen.queryByText(/hausse|baisse|stable/)).not.toBeInTheDocument();
  });

  it("propose une bulle d'explication accessible", () => {
    render(
      <KpiCard
        label="Sharpe"
        value="0,5"
        info={{ term: "Ratio de Sharpe", definition: "Rendement par unité de risque." }}
      />,
    );

    expect(screen.getByRole("button", { name: "C'est quoi : Ratio de Sharpe ?" })).toBeVisible();
  });
});
