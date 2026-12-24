import { describe, expect, it } from "vitest";

import { AA_LARGE_TEXT_AND_UI, AA_NORMAL_TEXT, contrastRatio } from "@/shared/lib/color-contrast";

import tokensCss from "./tokens.css?raw";

type Tokens = Record<string, string>;

/** Déclarations « --nom: valeur; » de chaque bloc, indexées par sélecteur. */
function parseBlocks(css: string): Map<string, Tokens> {
  const blocks = new Map<string, Tokens>();
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, selector = "", body = ""] of withoutComments.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const tokens: Tokens = {};
    for (const [, name = "", value = ""] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      tokens[name] = value.trim();
    }
    blocks.set(selector.trim().replace(/\s+/g, " "), tokens);
  }
  return blocks;
}

function resolve(tokens: Tokens, name: string): string {
  const value = tokens[name];
  if (value === undefined) {
    throw new Error(`Token absent : ${name}`);
  }
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference?.[1] === undefined ? value : resolve(tokens, reference[1]);
}

const blocks = parseBlocks(tokensCss);
const block = (selector: string): Tokens => blocks.get(selector) ?? {};

const dark = { ...block(':root, [data-theme="dark"]') };
const light = { ...dark, ...block('[data-theme="light"]') };
const variants: Record<string, Tokens> = { sombre: dark, clair: light };

const BACKGROUNDS = ["--bg", "--surface-1", "--surface-2"];
const TEXT_TOKENS = [
  "--text",
  "--text-muted",
  "--accent-text",
  "--gain-text",
  "--loss-text",
  "--warning-text",
  "--info-text",
  "--gold",
];
const UI_TOKENS = ["--accent", "--gain", "--loss", "--warning", "--info"];
const CHART_TOKENS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5", "--chart-6"];

describe("tokens de docs/02 §3 (EXT-88)", () => {
  it("l'application : presque noir, cartes à peine plus claires, un seul accent doré", () => {
    expect(dark).toMatchObject({
      "--bg": "#0a0a0b",
      "--surface-1": "#131315",
      "--surface-2": "#1c1c1f",
      "--border": "#2a2a2e",
      "--text": "#f4f2ec",
      "--text-muted": "#a8a69e",
      "--accent": "#e3bd76",
      "--accent-contrast": "#0a0a0b",
      "--gain": "#34e3a0",
      "--loss": "#ff6079",
      "--warning": "#ff9f43",
      "--info": "#5aa9ff",
    });
  });

  it("la partie publique : blanc à peine vert, surfaces blanches, vert pour l'action et l'accent", () => {
    expect(light).toMatchObject({
      "--bg": "#f3f7f5",
      "--surface-1": "#ffffff",
      "--surface-2": "#e9f1ed",
      "--text": "#10221c",
      "--text-muted": "#4a5f56",
      "--accent": "#00704f",
      "--accent-text": "#006548",
      "--gain": "#00694d",
      "--loss": "#a1273c",
      "--warning": "#c76a12",
      "--info": "#235982",
      "--info-text": "#235982",
    });
  });

  it("la partie publique titre en Bodoni Moda, l'application en Atkinson Hyperlegible (ADR-116)", () => {
    const publicSpace = block('[data-space="public"]');
    const appSpace = block('[data-space="app"]');

    expect(publicSpace["--font-display"]).toMatch(/^"Bodoni Moda Variable"/);
    expect(appSpace["--font-display"]).toMatch(/^"Atkinson Hyperlegible Next Variable"/);
    expect(publicSpace).toMatchObject({ "--radius-card": "14px", "--radius-field": "8px" });
    expect(appSpace["--radius-card"]).toBe("18px");
  });
});

describe.each(Object.entries(variants))("contrastes WCAG AA — thème %s", (_name, tokens) => {
  it.each(TEXT_TOKENS)("%s se lit sur tous les fonds (≥ 4,5:1)", (textToken) => {
    for (const background of BACKGROUNDS) {
      const ratio = contrastRatio(resolve(tokens, textToken), resolve(tokens, background));
      expect(ratio, `${textToken} sur ${background}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
  });

  it.each(UI_TOKENS)("%s se distingue des fonds comme élément d'interface (≥ 3:1)", (uiToken) => {
    for (const background of BACKGROUNDS) {
      const ratio = contrastRatio(resolve(tokens, uiToken), resolve(tokens, background));
      expect(ratio, `${uiToken} sur ${background}`).toBeGreaterThanOrEqual(AA_LARGE_TEXT_AND_UI);
    }
  });

  it("le texte des boutons principaux se lit sur l'accent (≥ 4,5:1)", () => {
    const ratio = contrastRatio(resolve(tokens, "--accent-contrast"), resolve(tokens, "--accent"));
    expect(ratio).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

describe("séries de graphiques (ADR-019 D7)", () => {
  it("gardent la palette Okabe-Ito d'origine en thème clair", () => {
    expect(CHART_TOKENS.map((name) => resolve(light, name))).toEqual([
      "#56b4e9",
      "#e69f00",
      "#009e73",
      "#cc79a7",
      "#0072b2",
      "#d55e00",
    ]);
  });

  it.each(CHART_TOKENS)("%s, pas sombre, se distingue des fonds sombres (≥ 3:1)", (chartToken) => {
    for (const background of BACKGROUNDS) {
      const ratio = contrastRatio(resolve(dark, chartToken), resolve(dark, background));
      expect(ratio, `${chartToken} sur ${background}`).toBeGreaterThanOrEqual(AA_LARGE_TEXT_AND_UI);
    }
  });
});
