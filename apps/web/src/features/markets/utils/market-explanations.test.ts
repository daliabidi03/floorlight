import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { modelTermOf } from "@/features/predictions/utils/model-terms";
import { GLOSSARY as glossary } from "@/test/fake-glossary";

/** Les dossiers de l'écran Marchés et de la fiche d'un instrument. */
const MARKET_FOLDERS = ["src/features/markets", "src/features/predictions"];
/** Ce que la fiche d'un instrument emprunte à d'autres fonctionnalités. */
const BORROWED_FILES = ["src/features/notifications/components/PriceAlertCard.tsx"];
/** Les cinq modèles de la tendance prévue par l'IA (ai-service, `trend_models.py`). */
const TREND_MODELS = ["NAIVE", "ARIMA", "XGBOOST", "XGBOOST_SENTIMENT", "LSTM"];
const CODE_PATTERN = /(?:glossaryCode|code)[:=] ?"([a-z0-9-]+)"/g;

function sourceFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((entry) => {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(entry) && !entry.includes(".test.") ? [path] : [];
  });
}

/** Chaque code de glossaire écrit dans le code de Marchés. */
function marketCodes(): string[] {
  const codes = new Set<string>();
  for (const file of [...MARKET_FOLDERS.flatMap(sourceFiles), ...BORROWED_FILES]) {
    for (const match of readFileSync(file, "utf8").matchAll(CODE_PATTERN)) {
      const code = match[1];
      if (code !== undefined) codes.add(code);
    }
  }
  for (const algorithm of TREND_MODELS) {
    const code = modelTermOf(algorithm);
    if (code !== null) codes.add(code);
  }
  return [...codes].sort();
}

describe("chaque valeur de Marchés s'explique en un clic (EXT-73)", () => {
  it("chaque terme utilisé sur Marchés dit comment, sur quelles données, d'où et selon quelle norme", () => {
    const terms = new Map(glossary.terms.map((term) => [term.code, term]));
    const codes = marketCodes();
    const incomplete = codes.filter((code) => {
      const term = terms.get(code);
      return (
        term === undefined ||
        [term.method, term.data, term.source, term.standard].some(
          (value) => value === null || value.length === 0,
        )
      );
    });

    expect(codes.length).toBeGreaterThan(60);
    expect(incomplete).toEqual([]);
  });
});
