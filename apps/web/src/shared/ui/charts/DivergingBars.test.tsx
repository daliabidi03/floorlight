import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DivergingBars } from "./DivergingBars";

const BARS = [
  { key: "rsi", label: "RSI", value: 0.12, valueText: "+12,0 %" },
  { key: "trend", label: "Tendance", value: -0.05, valueText: "−5,0 %" },
];

describe("barres divergentes (EXT-241, partie D)", () => {
  it("neutres : deux teintes de la palette des séries, jamais un gris qui se lit « désactivé »", () => {
    render(<DivergingBars label="Contributions" tone="neutral" bars={BARS} />);

    const list = screen.getByRole("list", { name: "Contributions" });
    const [up, down] = within(list).getAllByRole("listitem");
    expect(up?.innerHTML).toContain("bg-[var(--chart-1)]");
    expect(down?.innerHTML).toContain("bg-[var(--chart-2)]");
    expect(list.innerHTML).not.toContain("bg-text-muted");
  });

  it("marque l'axe zéro d'un trait lisible", () => {
    render(<DivergingBars label="Contributions" bars={BARS} />);

    expect(screen.getByRole("list", { name: "Contributions" }).innerHTML).toContain(
      "border-text-muted",
    );
  });
});

describe("contribution signée (EXT-241, partie D)", () => {
  it("ajoute « + » à une contribution positive dont le format ne l'écrit pas", async () => {
    const { signedText: signed } = await import("@/shared/i18n/format");

    expect(signed("12,0 %", 0.12)).toBe("+12,0 %");
    expect(signed("+0,12 pt", 0.12)).toBe("+0,12 pt");
    expect(signed("−5,0 %", -0.05)).toBe("−5,0 %");
    expect(signed("0,0 %", 0)).toBe("0,0 %");
  });
});
