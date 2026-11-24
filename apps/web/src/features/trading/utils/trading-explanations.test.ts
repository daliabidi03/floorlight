import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { GLOSSARY as glossary } from "@/test/fake-glossary";

import { ORDER_TYPE_GLOSSARY_CODES, TIME_IN_FORCE_GLOSSARY_CODES } from "./labels";

/** Les codes écrits dans le Trader : `code="…"`, `glossaryCode: "…"`. */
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

function traderCodes(): string[] {
  const codes = new Set<string>([
    ...Object.values(ORDER_TYPE_GLOSSARY_CODES),
    ...Object.values(TIME_IN_FORCE_GLOSSARY_CODES),
  ]);
  for (const file of sourceFiles("src/features/trading")) {
    for (const match of readFileSync(file, "utf8").matchAll(CODE_PATTERN)) {
      if (match[1] !== undefined) codes.add(match[1]);
    }
  }
  return [...codes].sort();
}

describe("chaque champ du Trader s'explique (EXT-74)", () => {
  it("chaque terme dit comment on l'obtient, sur quelles données, d'où et selon quelle norme", () => {
    const terms = new Map(glossary.terms.map((term) => [term.code, term]));
    const incomplete = traderCodes().filter((code) => {
      const term = terms.get(code);
      return (
        term === undefined ||
        [term.method, term.data, term.source, term.standard].some(
          (value) => value === null || value.length === 0,
        )
      );
    });

    expect(traderCodes().length).toBeGreaterThan(25);
    expect(incomplete).toEqual([]);
  });
});
