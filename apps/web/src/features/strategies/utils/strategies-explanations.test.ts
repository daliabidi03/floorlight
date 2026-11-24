import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isGlossaryCode } from "@/shared/lib/glossary";
import { GLOSSARY as glossary } from "@/test/fake-glossary";

/** Stratégies et Agent IA (EXT-77, EXT-78) : chaque terme de ces écrans a ses quatre réponses. */
const FOLDERS = ["src/features/strategies", "src/features/ai-agent"];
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

function codesOfScreens(): string[] {
  const codes = new Set<string>();
  for (const file of FOLDERS.flatMap(sourceFiles)) {
    for (const match of readFileSync(file, "utf8").matchAll(CODE_PATTERN)) {
      // Seuls les termes du glossaire : `code="custom"` d'un modèle de stratégie n'en est pas un
      if (match[1] !== undefined && isGlossaryCode(match[1])) codes.add(match[1]);
    }
  }
  return [...codes].sort();
}

describe("Stratégies et Agent IA s'expliquent (EXT-77, EXT-78)", () => {
  it("chaque terme dit comment on l'obtient, sur quelles données, d'où et selon quelle norme", () => {
    const terms = new Map(glossary.terms.map((term) => [term.code, term]));
    const incomplete = codesOfScreens().filter((code) => {
      const term = terms.get(code);
      return (
        term === undefined ||
        [term.method, term.data, term.source, term.standard].some(
          (value) => value === null || value.length === 0,
        )
      );
    });

    expect(codesOfScreens().length).toBeGreaterThan(10);
    expect(incomplete).toEqual([]);
  });
});
