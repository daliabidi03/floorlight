import { describe, expect, it } from "vitest";

import { addableWidgets, addWidget, moveWidget, removeWidget, rowWidths } from "./dashboard-layout";

describe("Disposition du tableau de bord (UI-02)", () => {
  it("déplace un widget, sans rien changer hors des bornes", () => {
    expect(moveWidget(["NEWS", "PERFORMANCE", "RISK_ALERTS"], 0, 2)).toEqual([
      "PERFORMANCE",
      "RISK_ALERTS",
      "NEWS",
    ]);
    expect(moveWidget(["NEWS", "PERFORMANCE"], 1, 0)).toEqual(["PERFORMANCE", "NEWS"]);
    expect(moveWidget(["NEWS"], 0, 1)).toEqual(["NEWS"]);
  });

  it("retire un widget et en ajoute un, une seule fois, à la fin", () => {
    expect(removeWidget(["NEWS", "PERFORMANCE"], "NEWS")).toEqual(["PERFORMANCE"]);
    expect(addWidget(["NEWS"], "PERFORMANCE")).toEqual(["NEWS", "PERFORMANCE"]);
    expect(addWidget(["NEWS"], "NEWS")).toEqual(["NEWS"]);
  });

  it("ne propose que les widgets permis qui ne sont pas affichés", () => {
    const available = [
      { code: "NEWS" as const, label: "Marchés en direct" },
      { code: "PERFORMANCE" as const, label: "Performance" },
    ];
    expect(addableWidgets(available, ["NEWS"])).toEqual([
      { code: "PERFORMANCE", label: "Performance" },
    ]);
  });
});

describe("rowWidths : une grille régulière, sans trou, dans l'ordre de l'utilisateur", () => {
  it("met deux demi-lignes qui se suivent sur une même ligne", () => {
    expect(rowWidths(["ALLOCATION", "RISK_SUMMARY", "POSITIONS"])).toEqual([
      "half",
      "half",
      "full",
    ]);
  });

  it("élargit une demi-ligne seule, avant une pleine ou en dernier", () => {
    expect(rowWidths(["RISK_SUMMARY", "POSITIONS", "RISK_ALERTS"])).toEqual([
      "full",
      "full",
      "full",
    ]);
    expect(rowWidths(["ALLOCATION", "RISK_SUMMARY", "RISK_ALERTS"])).toEqual([
      "half",
      "half",
      "full",
    ]);
  });

  it("garde les pleines lignes telles quelles", () => {
    expect(rowWidths(["MARKETS_PLANET", "PERFORMANCE"])).toEqual(["full", "full"]);
    expect(rowWidths([])).toEqual([]);
  });
});
