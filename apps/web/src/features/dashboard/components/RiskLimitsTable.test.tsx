import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CurrentLimitUsageResponse } from "@/shared/lib/api/generated/core-api";

import { RiskLimitsTable } from "./RiskLimitsTable";

const VAR: CurrentLimitUsageResponse = {
  kind: "MAX_DAILY_VAR",
  subject: null,
  warningThreshold: "0.0300",
  blockingThreshold: null,
  share: "0.004136",
  score: 8,
  level: "BELOW",
};

const BLOCKED_CLASS: CurrentLimitUsageResponse = {
  kind: "MAX_ASSET_CLASS_WEIGHT",
  subject: "EQUITY",
  warningThreshold: "0.8000",
  blockingThreshold: "0.9000",
  share: "0.925000",
  score: 100,
  level: "BLOCKING",
};

const SMALL_POSITIONS: CurrentLimitUsageResponse[] = ["KO", "AIR", "SAP"].map((subject) => ({
  kind: "MAX_POSITION_WEIGHT",
  subject,
  warningThreshold: "0.4000",
  blockingThreshold: "0.6000",
  share: "0.100000",
  score: 15,
  level: "BELOW",
}));

describe("les limites du risque en chiffres (EXT-211)", () => {
  it("donne la part et les deux seuils de chaque limite ; la VaR garde confiance et horizon", () => {
    render(<RiskLimitsTable usages={[BLOCKED_CLASS, VAR]} />);

    const table = screen.getByRole("table", { name: "Limites les plus sollicitées" });
    const [, equities, valueAtRisk] = within(table).getAllByRole("row");
    if (equities === undefined || valueAtRisk === undefined) {
      throw new Error("deux limites sont attendues");
    }
    // 92,5 % au-delà du blocage de 90 % : dit par le texte lu à l'écran, pas par la seule couleur
    expect(within(equities).getByRole("rowheader")).toHaveTextContent("Actions");
    expect(equities).toHaveTextContent(/92,5\s%, au-delà du blocage80\s%90\s%/);
    // 0,4136 % arrondi au centième ; pas de seuil de blocage : un tiret
    expect(within(valueAtRisk).getByRole("rowheader")).toHaveTextContent("VaR 95 % à 1 jour");
    // « 1 jour » insécable : jamais « 1 » seul en fin de ligne sur un téléphone
    expect(within(valueAtRisk).getByRole("rowheader").textContent).toContain("1\u00a0jour");
    expect(valueAtRisk).toHaveTextContent(/0,41\s%3\s%—/);
  });

  it("montre les trois limites les plus sollicitées, et rien sans limite", () => {
    const { rerender } = render(<RiskLimitsTable usages={[VAR, ...SMALL_POSITIONS]} />);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual([
      "VaR 95 % à 1\u00a0jour",
      "KO",
      "AIR",
    ]);

    rerender(<RiskLimitsTable usages={[]} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
