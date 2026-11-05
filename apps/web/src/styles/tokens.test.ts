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

describe("tokens de docs/02 §3", () => {
  it("reprend exactement les valeurs du thème sombre", () => {
    expect(dark).toMatchObject({
      "--bg": "#08070f",
      "--surface-1": "#100f1c",
      "--surface-2": "#191828",
      "--border": "#2a2840",
      "--text": "#f1f0fa",
      "--text-muted": "#a5a3bd",
      "--accent": "#b4a4ff",
      "--accent-contrast": "#120c2e",
      "--gain": "#34e3a0",
      "--loss": "#ff6079",
      "--warning": "#ff9f43",
      "--info": "#5aa9ff",
    });
  });

  it("reprend exactement les valeurs du thème clair", () => {
    expect(light).toMatchObject({
      "--bg": "#f6f6fc",
      "--surface-1": "#ffffff",
      "--surface-2": "#eeedf8",
      "--border": "#dedcf0",
      "--text": "#13122a",
      "--text-muted": "#55536f",
      "--accent": "#5b3df5",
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

/** « color-mix(in srgb, var(--x) 80%, transparent) » : le token mélangé et son opacité. */
function translucent(tokens: Tokens, name: string): { color: string; alpha: number } {
  const match = /color-mix\(in srgb, (var\((--[\w-]+)\)|#[0-9a-f]{6}) (\d+)%, transparent\)/i.exec(
    tokens[name] ?? "",
  );
  if (match === null) {
    throw new Error(`${name} n'est pas un mélange sRGB avec la transparence`);
  }
  const color = match[2] === undefined ? (match[1] ?? "") : resolve(tokens, match[2]);
  return { color, alpha: Number(match[3]) / 100 };
}

/** Une couleur d'opacité `alpha` posée sur un fond opaque, comme le navigateur la compose. */
function composite(top: string, alpha: number, bottom: string): string {
  const channels = (hex: string) =>
    [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  const mixed = channels(top).map((channel, index) =>
    Math.round(channel * alpha + (channels(bottom)[index] ?? 0) * (1 - alpha)),
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

const PAGE_GLOWS = ["--page-glow-1", "--page-glow-2", "--page-glow-3"];

describe.each(Object.entries(variants))(
  "tableau de bord « verre » — thème %s (ADR-022 D9)",
  (_name, tokens) => {
    // Le pire cas : une carte en verre posée au cœur de chaque lueur du fond, à pleine intensité,
    // ou là où deux lueurs se croisent
    const glowOver = (glow: string, backdrop: string) => {
      const { color, alpha } = translucent(tokens, glow);
      return composite(color, alpha, backdrop);
    };
    const background = resolve(tokens, "--bg");
    const glowsOnBackground = PAGE_GLOWS.map((glow) => glowOver(glow, background));
    const crossedGlows = PAGE_GLOWS.flatMap((glow) =>
      PAGE_GLOWS.filter((other) => other !== glow).map((other) =>
        glowOver(other, glowOver(glow, background)),
      ),
    );
    const fill = translucent(tokens, "--glass-fill");
    const glassCards = [background, ...glowsOnBackground, ...crossedGlows].map((backdrop) =>
      composite(fill.color, fill.alpha, backdrop),
    );

    it.each(TEXT_TOKENS)("%s se lit sur une carte en verre, partout (≥ 4,5:1)", (textToken) => {
      for (const card of glassCards) {
        const ratio = contrastRatio(resolve(tokens, textToken), card);
        expect(ratio, `${textToken} sur ${card}`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
      }
    });

    it.each(UI_TOKENS)("%s se distingue d'une carte en verre (≥ 3:1)", (uiToken) => {
      for (const card of glassCards) {
        const ratio = contrastRatio(resolve(tokens, uiToken), card);
        expect(ratio, `${uiToken} sur ${card}`).toBeGreaterThanOrEqual(AA_LARGE_TEXT_AND_UI);
      }
    });
  },
);
