import { describe, expect, it } from "vitest";

import type { AnalysisEntry } from "./analysis-index";
import {
  cellOf,
  DETAILED_COLUMNS,
  DICTIONARY,
  flattenRecord,
  type ReadAnalysis,
  toDetailedCsv,
  toDictionaryCsv,
} from "./detailed-export";

/** Un backtest réduit, avec la forme que market-engine renvoie. */
const BACKTEST = {
  id: "b1",
  jobId: "j1",
  name: "Croisement sur KO",
  symbol: "KO",
  initialCapital: "1E+4",
  isSynthetic: false,
  sources: [{ code: "YAHOO_FINANCE", retrievedAt: "2026-11-04T13:07:02Z" }],
  executionModelVersion: "1.0.0",
  createdAt: "2026-11-08T20:18:36Z",
  strategies: [
    {
      key: "s1",
      rules: { entry: [], stopLoss: null },
      metrics: { sharpeRatio: "1.13", maxDrawdown: "0.111" },
      equity: [
        { day: "2024-11-04", value: "10000.00" },
        { day: "2024-11-05", value: "9987.5" },
      ],
      explanation: [{ title: "Face à l'achat-conservation" }],
    },
  ],
};

const ENTRY: AnalysisEntry = {
  id: "b1",
  type: "BACKTEST",
  title: "Croisement sur KO",
  instrument: "KO",
  status: "DONE",
  at: "2026-11-08T20:18:36Z",
  isSynthetic: false,
  detail: null,
  reopen: { kind: "link", to: "/strategies?backtest=b1" },
  record: { kind: "backtest", id: "b1" },
};

function read(outcome: ReadAnalysis["outcome"]): ReadAnalysis {
  return {
    entry: ENTRY,
    service: "market-engine",
    endpoint: "/api/v1/market/backtests/b1",
    completeness: "complet",
    readAt: "2026-11-11T14:05:00.000Z",
    outcome,
  };
}

function byPath(path: string) {
  return flattenRecord(BACKTEST).find((value) => value.path === path);
}

describe("Export détaillé de Mes analyses (EXT-79)", () => {
  it("range chaque valeur : paramètres, provenance, versions, identifiants, horodatage, résultats", () => {
    expect(byPath("symbol")?.section).toBe("PARAMETERS");
    expect(byPath("strategies[0].rules.stopLoss")?.section).toBe("PARAMETERS");
    expect(byPath("isSynthetic")?.section).toBe("PROVENANCE");
    expect(byPath("sources[0].retrievedAt")?.section).toBe("PROVENANCE");
    expect(byPath("executionModelVersion")?.section).toBe("VERSIONS");
    expect(byPath("jobId")?.section).toBe("IDENTIFIERS");
    expect(byPath("createdAt")?.section).toBe("TIMESTAMPS");
    expect(byPath("strategies[0].metrics.sharpeRatio")?.section).toBe("RESULTS");
    expect(byPath("strategies[0].explanation[0].title")?.section).toBe("EXPLANATIONS");
  });

  it("numérote et date chaque étape d'une série", () => {
    expect(byPath("strategies[0].equity[1].value")).toEqual({
      path: "strategies[0].equity[1].value",
      section: "STEPS",
      step: 2,
      stepDate: "2024-11-05",
      value: "9987,5",
      nature: "nombre",
    });
  });

  it("date les séries parallèles par leur axe commun (jours ou années)", () => {
    const rows = flattenRecord({
      years: [2025, 2026],
      curves: { days: ["2025-11-06", "2025-11-07"], agent: [1, 1.02] },
    });

    expect(rows.find((row) => row.path === "curves.agent[1]")).toMatchObject({
      step: 2,
      stepDate: "2025-11-07",
      value: "1,02",
    });
    expect(rows.find((row) => row.path === "years[0]")).toMatchObject({ stepDate: "2025" });
  });

  it("garde une liste vide comme une valeur vide, pour ne rien perdre", () => {
    expect(byPath("strategies[0].rules.entry")).toMatchObject({ value: "", nature: "vide" });
  });

  it("écrit les valeurs pour un tableur en français, sans arrondi", () => {
    expect(cellOf("1E+4")).toEqual({ value: "1E+4", nature: "nombre" });
    expect(cellOf("-1121.6448701999998")).toEqual({
      value: "-1121,6448701999998",
      nature: "nombre",
    });
    expect(cellOf(false)).toEqual({ value: "non", nature: "booléen" });
    expect(cellOf("2026-11-08T20:18:36.696987Z").nature).toBe("date");
    expect(cellOf(null)).toEqual({ value: "", nature: "vide" });
  });

  it("donne pour chaque ligne l'analyse, sa source d'API, son niveau de détail et l'heure de lecture", () => {
    const csv = toDetailedCsv([read({ kind: "read", body: BACKTEST })]);
    const lines = csv.replace("﻿", "").split("\r\n");

    expect(lines[0]).toBe(DETAILED_COLUMNS.map((column) => column.header).join(";"));
    expect(lines).toContain(
      "b1;Backtest;Croisement sur KO;KO;2026-11-08T20:18:36Z;market-engine;/api/v1/market/backtests/b1;complet;Étapes;strategies[0].equity[1].value;2;2024-11-05;9987,5;nombre;2026-11-11T14:05:00.000Z",
    );
  });

  it("dit qu'une analyse n'a pas pu être relue, sans l'omettre", () => {
    const csv = toDetailedCsv([read({ kind: "failed", message: "Backtest introuvable" })]);

    expect(csv).toContain("Lecture impossible;;;;Backtest introuvable;texte");
  });

  it("décrit chaque colonne et chaque section dans le dictionnaire", () => {
    const dictionary = toDictionaryCsv();

    expect(DICTIONARY.filter((line) => line.element === "colonne")).toHaveLength(
      DETAILED_COLUMNS.length,
    );
    expect(dictionary).toContain("colonne;date_etape;");
    expect(dictionary).toContain("section;Étapes;");
    for (const line of DICTIONARY) {
      expect(line.description.length).toBeGreaterThan(10);
    }
  });
});
