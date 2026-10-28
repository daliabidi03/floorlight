import { describe, expect, it } from "vitest";

import type { NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";

import { filterFeeds } from "./news-feeds";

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
  }),
  feed({ code: "BOJ_NEWS", publisher: "Banque du Japon", isActive: false }),
];

describe("filterFeeds", () => {
  it("cherche dans le code, l'éditeur, l'adresse et les instruments, sans accents", () => {
    expect(filterFeeds(FEEDS, "europeenne", "all").map((item) => item.code)).toEqual(["ECB_PRESS"]);
    expect(filterFeeds(FEEDS, "ko", "all").map((item) => item.code)).toEqual(["YAHOO_KO"]);
    expect(filterFeeds(FEEDS, "yahoo.com", "all").map((item) => item.code)).toEqual(["YAHOO_KO"]);
  });

  it("sépare les flux actifs des flux archivés", () => {
    expect(filterFeeds(FEEDS, "", "active")).toHaveLength(2);
    expect(filterFeeds(FEEDS, "", "archived").map((item) => item.code)).toEqual(["BOJ_NEWS"]);
    expect(filterFeeds(FEEDS, "japon", "active")).toEqual([]);
  });
});
