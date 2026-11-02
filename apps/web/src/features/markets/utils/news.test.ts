import { describe, expect, it } from "vitest";

import { fakeNewsArticle } from "@/test/fake-market";

import {
  groupNewsByDay,
  hasNewsFilter,
  NO_NEWS_FILTER,
  newsAdvancedFilterCount,
  newsChips,
} from "./news";

function published(publishedAt: string) {
  return fakeNewsArticle({ publishedAt, link: `https://example.org/${publishedAt}` });
}

describe("fil d'actualités groupé par jour (ADR-022 D10)", () => {
  // Samedi 31/10/2026 10:00 à Tunis (09:00 UTC)
  const NOW = new Date("2026-10-31T09:00:00Z");

  it("dit « Aujourd'hui », « Hier », puis le jour de la semaine, du plus récent au plus ancien", () => {
    const days = groupNewsByDay(
      [
        published("2026-10-31T08:00:00Z"),
        published("2026-10-31T00:30:00Z"),
        published("2026-10-30T12:00:00Z"),
        published("2026-10-29T12:00:00Z"),
      ],
      "Africa/Tunis",
      NOW,
    );

    expect(days.map((day) => [day.label, day.articles.length])).toEqual([
      ["Aujourd'hui", 2],
      ["Hier", 1],
      ["jeudi 29/10/2026", 1],
    ]);
  });

  it("place chaque titre dans la journée du fuseau du lecteur", () => {
    // 23:30 UTC le 30/10 : déjà le 31/10 à Tunis (UTC+1), encore le 30/10 à New York
    const late = [published("2026-10-30T23:30:00Z")];

    expect(groupNewsByDay(late, "Africa/Tunis", NOW)[0]?.label).toBe("Aujourd'hui");
    expect(groupNewsByDay(late, "America/New_York", NOW)[0]?.label).toBe("Hier");
  });

  it("ne compte pas un texte de recherche fait d'espaces comme un filtre", () => {
    expect(hasNewsFilter({ ...NO_NEWS_FILTER, title: "   " })).toBe(false);
    expect(hasNewsFilter({ ...NO_NEWS_FILTER, period: "DAY" })).toBe(true);
  });
});

describe("pastilles et compteur des filtres du fil (B3)", () => {
  it("compte les filtres de la fenêtre et donne une pastille par instrument", () => {
    const filters = {
      ...NO_NEWS_FILTER,
      title: "BCE",
      language: "fr" as const,
      symbols: ["KO", "AIR"],
    };
    expect(newsAdvancedFilterCount(filters)).toBe(2);
    const chips = newsChips(
      filters,
      (code) => code,
      (symbol) => (symbol === "KO" ? "Coca-Cola (KO)" : symbol),
    );
    expect(chips.map((chip) => chip.label)).toEqual([
      "« BCE »",
      "En français",
      "Coca-Cola (KO)",
      "AIR",
    ]);
    expect(chips[2]?.without.symbols).toEqual(["AIR"]);
  });
});
