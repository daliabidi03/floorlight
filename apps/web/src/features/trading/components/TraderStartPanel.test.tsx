import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakePortfolio, fakePosition } from "@/test/fake-portfolios";
import { fakeOrder } from "@/test/fake-trading";

import { TraderStartPanel } from "./TraderStartPanel";

function parentOf(element: HTMLElement): HTMLElement {
  const parent = element.parentElement;
  if (parent === null) {
    throw new Error("titre sans bloc");
  }
  return parent;
}

function plain(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("Trader sans instrument choisi (EXT-243, A.2 n° 5)", () => {
  it("montre l'argent disponible, les positions, les ordres en attente et les derniers exécutés", () => {
    render(
      <TraderStartPanel
        portfolio={fakePortfolio({
          cash: "40000.00",
          totalValue: "101500.00",
          investedValue: "61500.00",
        })}
        positions={[fakePosition()]}
        orders={[
          fakeOrder({ id: "o1", status: "PENDING", symbol: "MC" }),
          fakeOrder({
            id: "o2",
            status: "FILLED",
            symbol: "KO",
            updatedAt: "2026-11-26T17:58:00Z",
          }),
        ]}
        onPick={() => undefined}
      />,
    );

    const panel = screen.getByRole("region", { name: /Portefeuille actif/ });
    expect(plain(panel.textContent)).toContain("Liquidités disponibles40 000,00 USD");
    expect(plain(panel.textContent)).toContain("Valeur totale101 500,00 USD");
    const executed = parentOf(screen.getByRole("heading", { name: "Derniers ordres exécutés" }));
    expect(within(executed).getByText("KO")).toBeInTheDocument();
    expect(within(executed).queryByText("MC")).toBeNull();
    const waiting = parentOf(screen.getByRole("heading", { name: "Ordres en attente" }));
    expect(within(waiting).getByText("MC")).toBeInTheDocument();
  });
});
