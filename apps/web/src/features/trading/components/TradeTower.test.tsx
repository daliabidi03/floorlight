import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PreTradeCheckResponse } from "@/shared/lib/api/generated/core-api";

import { TradeTower } from "./TradeTower";

function check(before: string, after: string, isBlocked = false): PreTradeCheckResponse {
  return {
    referenceCurrency: "USD",
    score: isBlocked ? 100 : 20,
    light: isBlocked ? "RED" : "GREEN",
    isBlocked,
    reasons: ["Raison du serveur."],
    usages: [
      {
        kind: "MAX_POSITION_WEIGHT",
        subject: "KO",
        warningThreshold: "0.40",
        blockingThreshold: "0.60",
        before,
        after,
        score: 20,
        level: "BELOW",
      },
    ],
  } as PreTradeCheckResponse;
}

const BASE = {
  isLoading: false,
  hasProblem: false,
  symbol: "KO",
  held: "10",
  soldQuantity: null,
  closedReason: null,
};

describe("TradeTower (tour du capital)", () => {
  it("dit la part avant et après, la limite et le feu", () => {
    render(<TradeTower {...BASE} check={check("0.200000", "0.650000", true)} />);

    expect(screen.getByText(/65,0\s%/)).toBeInTheDocument();
    expect(screen.getByText(/Avant : 20,0\s%/)).toBeInTheDocument();
    expect(screen.getByText(/Limite : 60,0\s%/)).toBeInTheDocument();
    expect(screen.getByText("Raison du serveur.")).toBeInTheDocument();
  });

  it("reste éteinte, et dit pourquoi, sans quantité, sans calcul ou hors concours", () => {
    const view = render(<TradeTower {...BASE} check={null} />);
    expect(screen.getByRole("status")).toHaveTextContent("Saisissez une quantité");

    view.rerender(<TradeTower {...BASE} check={null} hasProblem />);
    expect(screen.getByRole("status")).toHaveTextContent("n'a pas pu être calculé");

    view.rerender(<TradeTower {...BASE} check={null} closedReason="Le concours est terminé." />);
    expect(screen.getByRole("status")).toHaveTextContent("Le concours est terminé.");

    view.rerender(<TradeTower {...BASE} check={null} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Calcul en cours");
  });

  it("prévient d'une vente plus grande que la position", () => {
    render(<TradeTower {...BASE} check={check("0.200000", "0.000000")} soldQuantity={50} />);

    expect(screen.getByText(/Vous ne détenez que 10 KO/)).toBeInTheDocument();
  });
});
