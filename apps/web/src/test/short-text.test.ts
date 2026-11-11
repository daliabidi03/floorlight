import { describe, expect, it } from "vitest";

/**
 * Texte minimaliste (EXT-61) : une idée par phrase, jamais de pavé à l'écran. Un paragraphe visible
 * de plus de 220 caractères doit être découpé, ou son détail rangé dans une explication qui s'ouvre
 * à la demande (`MoreDetails`, bulle ⓘ). Les crédits en petits caractères (`text-xs`) et la page
 * du design system, qui documente l'interface, ne sont pas comptés.
 */
const COMPONENTS = import.meta.glob<string>("/src/features/**/*.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

const MAX_PARAGRAPH_LENGTH = 220;
const DOCUMENTATION_FOLDER = "/src/features/design-system/";
const PARAGRAPH = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;

/** Le texte lu à l'écran, à peu près : sans balises, chaque expression comptée comme un mot. */
function visibleText(body: string): string {
  let text = body.replaceAll('{" "}', " ");
  // Les expressions imbriquées se réduisent de l'intérieur vers l'extérieur
  for (let previous = ""; previous !== text;) {
    previous = text;
    text = text.replace(/\{[^{}]*\}/g, "X");
  }
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isOnDemand(source: string, position: number): boolean {
  const before = source.slice(0, position);
  return before.lastIndexOf("<MoreDetails") > before.lastIndexOf("</MoreDetails>");
}

describe("texte minimaliste (EXT-61)", () => {
  it("aucun paragraphe visible ne dépasse 220 caractères", () => {
    const blocks = Object.entries(COMPONENTS)
      .filter(([path]) => !path.endsWith(".test.tsx") && !path.startsWith(DOCUMENTATION_FOLDER))
      .flatMap(([path, source]) =>
        [...source.matchAll(PARAGRAPH)]
          .filter((match) => !(match[1] ?? "").includes("text-xs"))
          .filter((match) => !isOnDemand(source, match.index))
          .map((match) => ({ path, text: visibleText(match[2] ?? "") }))
          .filter(({ text }) => text.length > MAX_PARAGRAPH_LENGTH)
          .map(({ path: file, text }) => `${file} : ${text.slice(0, 60)}…`),
      );

    expect(blocks).toEqual([]);
  });
});
