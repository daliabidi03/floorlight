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
const colorblind = block('[data-palette="colorblind"]');
const variants: Record<string, Tokens> = {
  sombre: dark,
  clair: light,
  "sombre daltonien": { ...dark, ...colorblind },
  "clair daltonien": {
    ...light,
    ...colorblind,
    ...block('[data-theme="light"][data-palette="colorblind"]'),
  },
};

const BACKGROUNDS = ["--bg", "--surface-1", "--surface-2"];
const TEXT_TOKENS = [
  "--text",
  "--text-muted",
  "--accent-text",
  "--gain-text",
  "--loss-text",
  "--warning-text",
  "--info-text",
];
const UI_TOKENS = ["--accent", "--gain", "--loss", "--warning", "--info"];

describe("tokens de docs/02 §3", () => {
  it("reprend exactement les valeurs du thème sombre", () => {
    expect(dark).toMatchObject({
      "--bg": "#0a0e14",
      "--surface-1": "#11161f",
      "--surface-2": "#171e2a",
      "--border": "#243042",
      "--text": "#e8edf4",
      "--text-muted": "#93a1b5",
      "--accent": "#f2b544",
      "--accent-contrast": "#1a1406",
      "--gain": "#2bd4a4",
      "--loss": "#ff6b6b",
      "--warning": "#ff9f43",
      "--info": "#5aa9ff",
    });
  });

  it("reprend exactement les valeurs du thème clair", () => {
    expect(light).toMatchObject({
      "--bg": "#f7f5f0",
      "--surface-1": "#ffffff",
      "--surface-2": "#f0ece3",
      "--border": "#e3ded3",
      "--text": "#141821",
      "--text-muted": "#5b6474",
      "--accent": "#b7791f",
      "--gain": "#0f8a6a",
      "--loss": "#d64545",
      "--warning": "#c76a12",
      "--info": "#2f6fd1",
    });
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
