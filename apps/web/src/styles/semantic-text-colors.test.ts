import { describe, expect, it } from "vitest";

/**
 * Garde-fou de docs/02 §3 : quand une couleur sémantique colore du texte, on utilise sa variante
 * --*-text (≥ 4,5:1). La couleur de base (text-gain, text-accent…) n'atteint que 3:1 en thème
 * clair : elle n'est permise que sur une icône décorative, marquée aria-hidden="true".
 */
const BASE_COLOR_AS_TEXT = /\btext-(accent|gain|loss|warning|info)(?![\w-])/;
const DECORATIVE_MARKER = 'aria-hidden="true"';

function findBaseColorsUsedAsText(files: Record<string, string>): string[] {
  return Object.entries(files).flatMap(([path, content]) =>
    content
      .split("\n")
      .flatMap((line, index) =>
        BASE_COLOR_AS_TEXT.test(line) && !line.includes(DECORATIVE_MARKER)
          ? [`${path}:${String(index + 1)}`]
          : [],
      ),
  );
}

const componentSources = import.meta.glob<string>(["/src/**/*.tsx", "!/src/**/*.test.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("couleurs sémantiques utilisées comme texte (docs/02 §3)", () => {
  it("détecte une couleur de base sur du texte et accepte les variantes et les icônes", () => {
    const violations = findBaseColorsUsedAsText({
      "fautif.tsx": '<span className="text-gain">+2,4 %</span>',
      "variante.tsx": '<span className="text-gain-text">+2,4 %</span>',
      "bouton.tsx": '<button className="bg-accent text-accent-contrast">Acheter</button>',
      "icone.tsx": '<Lightbulb aria-hidden="true" className="text-accent" />',
    });
    expect(violations).toEqual(["fautif.tsx:1"]);
  });

  it("aucun composant n'écrit de texte avec une couleur de base", () => {
    expect(Object.keys(componentSources).length).toBeGreaterThan(0);
    expect(findBaseColorsUsedAsText(componentSources)).toEqual([]);
  });
});
