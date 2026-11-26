import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { AnalysisEntry } from "../utils/analysis-index";
import { DetailedExport } from "./DetailedExport";

describe("DetailedExport", () => {
  it("replie le dictionnaire des colonnes comme les autres volets, flèche commune et sans triangle natif (EXT-241, partie D)", async () => {
    const { container } = render(<DetailedExport entries={[]} />);

    const summary = container.querySelector("summary");
    if (summary === null) {
      throw new Error("volet du dictionnaire introuvable");
    }
    // Le triangle du navigateur est masqué ; la flèche des volets repliés le remplace
    expect(summary).toHaveClass("list-none");
    expect(summary.querySelector("svg")).not.toBeNull();
    expect(summary).toHaveTextContent("Dictionnaire des colonnes");

    await userEvent.setup().click(screen.getByText("Dictionnaire des colonnes"));
    expect(screen.getByText("date_etape")).toBeVisible();
  });

  it("compte les analyses filtrées, toutes pages confondues, pas celles de la page (EXT-242)", () => {
    const entries: AnalysisEntry[] = Array.from({ length: 52 }, (_, index) => ({
      id: `a${String(index)}`,
      type: "BACKTEST",
      title: "Analyse",
      instrument: "KO",
      status: "DONE",
      at: "2026-11-01T10:00:00Z",
      isSynthetic: false,
      detail: null,
      reopen: { kind: "none" },
      record: { kind: "backtest", id: `a${String(index)}` },
    }));
    render(<DetailedExport entries={entries} />);

    expect(
      screen.getByText(
        "Les 20 plus récentes des 52 analyses filtrées ; filtrez pour en choisir d'autres.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/affichées/)).not.toBeInTheDocument();
  });
});
