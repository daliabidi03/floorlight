import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// Lu tel quel sur le disque : importé, le CSS passerait par Tailwind avant le test
const globalCss = readFileSync("src/styles/global.css", "utf8");

/**
 * Garde-fou de l'échelle typographique (docs/02 §6) : `global.css` remet l'échelle de Tailwind à
 * zéro (`--text-*: initial`) puis définit 12 à 44 px. Une taille absente de l'échelle (`text-5xl`)
 * ne produit aucune règle : le texte retombe à 16 px sans que rien ne le signale (lot E, chiffres de
 * « Découvrir »). Au-delà de 44 px, un titre prend une taille explicite (`text-[clamp(…)]`).
 */
const SIZE_CLASS = /(?<![\w-])(?:[a-z0-9]+:)*text-(xs|sm|base|lg|[0-9]*xl)(?![\w-])/g;

function definedSizes(css: string): Set<string> {
  return new Set([...css.matchAll(/--text-([a-z0-9]+):/g)].map((match) => match[1] ?? ""));
}

function undefinedSizesUsed(files: Record<string, string>, defined: Set<string>): string[] {
  return Object.entries(files).flatMap(([path, content]) =>
    [...content.matchAll(SIZE_CLASS)]
      .filter((match) => !defined.has(match[1] ?? ""))
      .map((match) => `${path} : ${match[0]}`),
  );
}

const sources = import.meta.glob<string>(
  ["/src/**/*.tsx", "/src/**/*.ts", "!/src/**/*.test.tsx", "!/src/**/*.test.ts"],
  { query: "?raw", import: "default", eager: true },
);

describe("échelle typographique (docs/02 §6)", () => {
  it("repère une taille que l'échelle ne définit pas, même derrière un préfixe d'écran", () => {
    const defined = new Set(["sm", "3xl"]);

    expect(
      undefinedSizesUsed(
        { "a.tsx": '<p className="text-sm md:text-5xl">', "b.tsx": '<p className="text-3xl">' },
        defined,
      ),
    ).toEqual(["a.tsx : md:text-5xl"]);
  });

  it("aucun composant n'utilise une taille absente de l'échelle", () => {
    expect(undefinedSizesUsed(sources, definedSizes(globalCss))).toEqual([]);
  });
});
