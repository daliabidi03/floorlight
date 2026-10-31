import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { fakeBacktest } from "@/test/fake-strategies";
import { renderWithQueryClient } from "@/test/render";

import { MetricsComparisonTable } from "./MetricsComparisonTable";

const [HOLD, CROSSOVER] = fakeBacktest().strategies;

describe("mesures côte à côte (ANA-05)", () => {
  it("ne désigne pas de meilleure valeur entre deux valeurs affichées pareil", () => {
    stubPlatform({});
    if (HOLD === undefined || CROSSOVER === undefined) {
      throw new Error("le backtest factice a deux stratégies");
    }
    renderWithQueryClient(
      <MetricsComparisonTable
        caption="Mesures"
        csvFileName="mesures.csv"
        areAmountsComparable
        columns={[
          // 9,9547 et 9,9479 s'affichent tous deux 9,95 USD ; 9,90 et 9,40 se distinguent
          {
            key: "a",
            header: "A",
            currency: "USD",
            metrics: { ...HOLD.metrics, feesPaid: "9.9547", executionCosts: "9.90" },
          },
          {
            key: "b",
            header: "B",
            currency: "USD",
            metrics: { ...CROSSOVER.metrics, feesPaid: "9.9479", executionCosts: "9.40" },
          },
        ]}
      />,
    );

    const table = screen.getByRole("table", { name: "Mesures" });
    const fees = within(table).getByRole("row", { name: /Frais payés/ });
    expect(fees).toHaveTextContent(/9,95\sUSD\s*9,95\sUSD/);
    expect(fees).not.toHaveTextContent("la meilleure");
    expect(within(table).getByRole("row", { name: /Fourchette et impact/ })).toHaveTextContent(
      /9,40\sUSD \(la meilleure\)/,
    );
  });
});
