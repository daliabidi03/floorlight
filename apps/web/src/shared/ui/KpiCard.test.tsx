import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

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
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche une hausse avec signe, flèche, couleur de gain et texte pour lecteur d'écran", () => {
    renderWithQueryClient(
      <KpiCard label="Valeur" value="1 000,00 USD" change={0.024} period="sur 1 mois" />,
    );

    expect(changeLine()).toHaveClass("text-gain-text");
    expect(changeLine()).toHaveTextContent(/hausse de\s*\+2,4\s%\s*sur 1 mois/);
  });

  it("affiche une baisse avec la couleur de perte : la couleur n'est jamais le seul signal", () => {
    renderWithQueryClient(<KpiCard label="P&L" value="-50,00 EUR" change={-0.031} />);

    expect(changeLine()).toHaveClass("text-loss-text");
    expect(changeLine()).toHaveTextContent(/baisse de\s*-3,1\s%/);
  });

  it("affiche une variation nulle comme stable, sans couleur de gain ni de perte", () => {
    renderWithQueryClient(<KpiCard label="Liquidités" value="0,00 TND" change={0} />);

    expect(changeLine()).toHaveClass("text-text-muted");
    expect(changeLine()).toHaveTextContent(/stable/);
  });

  it("n'affiche pas de ligne de variation quand il n'y en a pas", () => {
    renderWithQueryClient(<KpiCard label="VaR 95 % à 1 jour" value="1 840,00 USD" />);

    expect(screen.queryByText(/hausse|baisse|stable/)).not.toBeInTheDocument();
  });

  it("propose une bulle d'explication accessible, lue dans le glossaire central", async () => {
    stubPlatform({});
    renderWithQueryClient(
      <MemoryRouter>
        <KpiCard label="PER" value="23,0" glossaryCode="price-earnings" />
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole("button", { name: "C'est quoi : PER ?" }));

    expect(await screen.findByText("PER (cours / bénéfice)")).toBeVisible();
    expect(screen.getByText(/Exemple : Un cours de 70 USD/)).toBeVisible();
  });

  it("garde le séparateur des milliers visible dans la police des grands chiffres (EXT-43)", () => {
    renderWithQueryClient(
      <KpiCard label="Votre portefeuille" value={"101\u202f860,00\u00a0USD"} />,
    );

    expect(
      screen.getByText("101\u00a0860,00\u00a0USD", { normalizer: (text) => text }),
    ).toBeVisible();
  });
});
