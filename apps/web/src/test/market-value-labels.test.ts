import { describe, expect, it } from "vitest";

/**
 * Règle d'or 19 : une valeur de marché dit toujours sa catégorie. Un composant qui affiche un cours
 * en direct affiche donc aussi son origine ; sinon, en Réel différé, une action tunisienne simulée
 * passerait pour une cotation réelle.
 */
const COMPONENTS = import.meta.glob<string>("/src/features/**/*.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

const SHOWS_LIVE_PRICE = /<LivePrice\b/;
const SHOWS_ORIGIN = /<QuoteSourceMark\b|<DataModeBadge\b/;

describe("origine des cours en direct (règle d'or 19)", () => {
  it("tout composant qui affiche un cours en direct affiche aussi son origine", () => {
    const withoutOrigin = Object.entries(COMPONENTS)
      .filter(([path]) => !path.endsWith(".test.tsx"))
      .filter(([, source]) => SHOWS_LIVE_PRICE.test(source) && !SHOWS_ORIGIN.test(source))
      .map(([path]) => path);

    expect(withoutOrigin).toEqual([]);
  });
});
