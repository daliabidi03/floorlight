import { describe, expect, it } from "vitest";

import { AA_NORMAL_TEXT, contrastRatio } from "@/shared/lib/color-contrast";

import terminalCss from "./terminal.css?raw";
import tokensCss from "./tokens.css?raw";

/** Les déclarations « --nom: valeur; » du seul bloc [data-shell="terminal"]. */
function terminalTokens(): Record<string, string> {
  const css = terminalCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const body = /\[data-shell="terminal"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
      name,
      value.trim(),
    ]),
  );
}

const tokens = terminalTokens();
const BACKGROUNDS = ["--bg", "--surface-sidebar", "--surface-1", "--surface-2"];
// Tout ce qui écrit du texte, petit compris (WCAG AA, B1 de la demande du 20/11/2026)
const TEXT_TOKENS = [
  "--text",
  "--text-muted",
  "--text-faint",
  "--accent-text",
  "--gain",
  "--loss",
  "--warning",
  "--info",
  "--ai",
];

describe("tokens « Terminal institutionnel » (EXT-191, ADR-096 D2)", () => {
  it.each(TEXT_TOKENS)("%s atteint 4,5:1 sur les quatre fonds", (name) => {
    for (const background of BACKGROUNDS) {
      const ratio = contrastRatio(tokens[name] ?? "", tokens[background] ?? "");
      expect({ name, background, isReadable: ratio >= AA_NORMAL_TEXT }).toEqual({
        name,
        background,
        isReadable: true,
      });
    }
  });

  it("garde les valeurs de départ, sauf les trois teintes éclaircies pour le contraste", () => {
    expect(tokens["--bg"]).toBe("#080d16");
    expect(tokens["--surface-2"]).toBe("#142033");
    // #718096, #f04458 et #9270e8 échouaient sur la surface élevée (4,07, 4,42 et 4,44:1)
    expect([tokens["--text-faint"], tokens["--loss"], tokens["--ai"]]).toEqual([
      "#7b899e",
      "#f14b5e",
      "#9574e9",
    ]);
  });

  it("ne touche jamais la racine ni les pages publiques : un seul bloc, sous l'attribut de la coque", () => {
    const selectors = [...terminalCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map(
      ([, selector = ""]) => selector.trim(),
    );
    expect(selectors).toEqual(['[data-shell="terminal"]']);
    expect(tokensCss).not.toContain("data-shell");
  });
});
