import { describe, expect, it } from "vitest";

import type { NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";

import {
  NO_FEED_FILTERS,
  feedChips,
  feedFilterCount,
  filterFeeds,
  subjectChoices,
  withoutFeedDialogFilters,
} from "./news-feeds";

function feed(overrides: Partial<NewsFeedResponse>): NewsFeedResponse {
  return {
    code: "ECB_PRESS",
    source: "ECB_RSS",
    publisher: "Banque centrale européenne",
    url: "https://www.ecb.europa.eu/rss/press.html",
    language: "en",
    symbols: [],
    zones: ["EA"],
    theme: "CENTRAL_BANKS",
    isActive: true,
    lastFetchedAt: null,
    lastError: null,
    articleCount: 0,
    version: 1,
    updatedAt: "2026-10-28T03:00:00Z",
    ...overrides,
  };
}

const FEEDS = [
  feed({}),
  feed({
    code: "YAHOO_KO",
    publisher: "Yahoo Finance",
    url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO",
    symbols: ["KO"],
    zones: [],
  }),
  feed({ code: "BOJ_NEWS", publisher: "Banque du Japon", zones: ["JP"], isActive: false }),
  feed({
    code: "ILBOURSA_FR",
    publisher: "Ilboursa",
    url: "https://www.ilboursa.com/rss",
    language: "fr",
    zones: ["TN"],
    lastError: "HTTP 503",
  }),
  feed({ code: "ALLAFRICA_FR", publisher: "AllAfrica", language: "fr", zones: [] }),
];

function codes(filters: Partial<typeof NO_FEED_FILTERS>): string[] {
  return filterFeeds(FEEDS, { ...NO_FEED_FILTERS, status: "all", ...filters }).map(
    (item) => item.code,
  );
}

describe("filterFeeds", () => {
  it("cherche dans le code, l'éditeur, l'adresse et les instruments, sans accents", () => {
    expect(codes({ query: "europeenne" })).toEqual(["ECB_PRESS"]);
    expect(codes({ query: "ko" })).toEqual(["YAHOO_KO"]);
    expect(codes({ query: "yahoo.com" })).toEqual(["YAHOO_KO"]);
  });

  it("trouve aussi un flux par sa zone ou sa langue écrites en clair", () => {
    expect(codes({ query: "tunisie" })).toEqual(["ILBOURSA_FR"]);
    expect(codes({ query: "francais" })).toEqual(["ILBOURSA_FR", "ALLAFRICA_FR"]);
  });

  it("sépare les flux actifs des flux archivés", () => {
    expect(codes({ status: "active" })).toHaveLength(4);
    expect(codes({ status: "archived" })).toEqual(["BOJ_NEWS"]);
    expect(codes({ status: "active", query: "japon" })).toEqual([]);
  });

  it("filtre par langue, par sujet et sur les lectures en erreur", () => {
    expect(codes({ language: "fr" })).toEqual(["ILBOURSA_FR", "ALLAFRICA_FR"]);
    expect(codes({ subject: "GENERAL" })).toEqual(["ALLAFRICA_FR"]);
    expect(codes({ subject: "INSTRUMENTS" })).toEqual(["YAHOO_KO"]);
    expect(codes({ subject: "TN" })).toEqual(["ILBOURSA_FR"]);
    expect(codes({ isFailingOnly: true })).toEqual(["ILBOURSA_FR"]);
  });
});

describe("filtres de la fenêtre", () => {
  const chosen = {
    ...NO_FEED_FILTERS,
    query: "bourse",
    language: "fr" as const,
    subject: "TN" as const,
    isFailingOnly: true,
  };

  it("compte les filtres de la fenêtre, sans la recherche ni l'état", () => {
    expect(feedFilterCount(NO_FEED_FILTERS)).toBe(0);
    expect(feedFilterCount(chosen)).toBe(3);
    expect(withoutFeedDialogFilters(chosen)).toEqual({ ...NO_FEED_FILTERS, query: "bourse" });
  });

  it("donne une pastille par filtre actif, qui le retire seul", () => {
    const chips = feedChips(chosen);
    expect(chips.map((chip) => chip.label)).toEqual([
      "« bourse »",
      "Français",
      "Tunisie",
      "Lecture en erreur",
    ]);
    expect(chips[2]?.without).toEqual({ ...chosen, subject: "" });
  });

  it("propose le fil général, les instruments, puis les zones des flux par ordre alphabétique", () => {
    expect(subjectChoices(FEEDS)).toEqual(["GENERAL", "INSTRUMENTS", "JP", "TN", "EA"]);
  });
});
