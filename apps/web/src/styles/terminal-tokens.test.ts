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
  "--gain-text",
  "--loss-text",
  "--warning-text",
  "--info-text",
  "--ai-text",
];
/** Le texte coloré et la couleur de son fond teinté (une case rouge, une pastille). */
const TINTED_TEXT: [text: string, tint: string][] = [
  ["--gain-text", "--gain"],
  ["--loss-text", "--loss"],
  ["--warning-text", "--warning"],
  ["--info-text", "--info"],
  ["--ai-text", "--ai"],
];
const TINT_SHARES = [0.1, 0.15, 0.2, 0.25];

/** Un hexadécimal sur un autre, à une part donnée (comme color-mix en sRGB). */
function mix(top: string, bottom: string, share: number): string {
  const channels = (hex: string) =>
    [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
  const [a, b] = [channels(top), channels(bottom)];
  return `#${a
    .map((value, index) => Math.round(value * share + (b[index] ?? 0) * (1 - share)))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`;
}

/** La valeur d'un token, en suivant « var(--autre) ». */
function resolved(name: string): string {
  const value = tokens[name] ?? "";
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference?.[1] === undefined ? value : resolved(reference[1]);
}

describe("tokens « Command Center » (EXT-243, ADR-110 ; EXT-191, ADR-096 D2)", () => {
  it.each(TEXT_TOKENS)("%s atteint 4,5:1 sur les quatre fonds", (name) => {
    for (const background of BACKGROUNDS) {
      const ratio = contrastRatio(resolved(name), resolved(background));
      expect({ name, background, isReadable: ratio >= AA_NORMAL_TEXT }).toEqual({
        name,
        background,
        isReadable: true,
      });
    }
  });

  it.each(TINTED_TEXT)("%s reste lisible sur un fond teinté de %s", (text, tint) => {
    for (const background of BACKGROUNDS) {
      for (const share of TINT_SHARES) {
        const ground = mix(resolved(tint), resolved(background), share);
        const ratio = contrastRatio(resolved(text), ground);
        expect({ text, ground, isReadable: ratio >= AA_NORMAL_TEXT }).toEqual({
          text,
          ground,
          isReadable: true,
        });
      }
    }
  });

  it("garde les couleurs du Command Center telles que la demande les donne (EXT-243, A.1)", () => {
    expect(
      ["--bg", "--surface-1", "--surface-2", "--border", "--text", "--text-muted"].map(
        (name) => tokens[name],
      ),
    ).toEqual(["#080d16", "#101927", "#121c2b", "#263244", "#f5f7fa", "#8493a7"]);
    expect(
      [
        "--gain",
        "--loss",
        "--info",
        "--info-text",
        "--warning",
        "--accent",
        "--button-primary",
      ].map((name) => tokens[name]),
    ).toEqual(["#00c98b", "#f04458", "#4c8dff", "#7fb0ff", "#f5b94c", "#00c98b", "#00c98b"]);
    // EXT-191 : #718096 et #9270e8 échouaient sur la surface élevée (4,07 et 4,44:1), gardés éclaircis
    expect([tokens["--text-faint"], tokens["--ai"]]).toEqual(["#7b899e", "#9574e9"]);
  });

  it("ne touche jamais la racine ni les pages publiques : un seul bloc, sous l'attribut de la coque", () => {
    const selectors = [...terminalCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map(
      ([, selector = ""]) => selector.trim(),
    );
    expect(selectors).toEqual(['[data-shell="terminal"]']);
    expect(tokensCss).not.toContain("data-shell");
  });
});
