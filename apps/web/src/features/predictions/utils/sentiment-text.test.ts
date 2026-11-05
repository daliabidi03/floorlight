import { describe, expect, it } from "vitest";

import { formatAxisDay, formatSentiment, sentimentSummary } from "./sentiment-text";

const DAY = { day: "2026-10-20", rollingScore: 0, positive: 1, neutral: 0, negative: 0 };

describe("textes du sentiment (IA-SNT-01)", () => {
  it("signe le score, sans zéro négatif", () => {
    expect(formatSentiment(0.754)).toBe("+0,75");
    expect(formatSentiment(-0.25)).toBe("-0,25");
    expect(formatSentiment(0)).toBe("0,00");
    expect(formatSentiment(-0.0005)).toBe("0,00");
    expect(formatSentiment(0.004)).toBe("0,00");
  });

  it("écrit un jour de l'axe en jour et mois", () => {
    expect(formatAxisDay("2026-10-20")).toBe("20/10");
  });

  it("pondère la moyenne par le nombre de titres et écrit les milliers en français", () => {
    const summary = sentimentSummary([
      { ...DAY, score: 0.5, articles: 1500 },
      { ...DAY, day: "2026-10-21", score: -0.1, articles: 500 },
    ]);

    expect(summary).toMatch(/^sur 2 jours avec des actualités, 2\s000 titres analysés sont/);
    expect(summary).toContain("plutôt positifs (moyenne +0,35, de -1 à +1)");
  });

  it("accorde la phrase au singulier", () => {
    expect(sentimentSummary([{ ...DAY, score: -0.6, articles: 1 }])).toBe(
      "sur 1 jour avec des actualités, 1 titre analysé est plutôt négatif (moyenne -0,60, de -1 à +1).",
    );
  });
});
