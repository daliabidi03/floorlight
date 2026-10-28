import type { FeedLanguage, NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";
import { normalizeForSearch } from "@/shared/lib/search-text";

import { type StatusFilter, matchesStatus } from "./status-filter";

export const LANGUAGE_LABELS: Record<FeedLanguage, string> = {
  en: "Anglais",
  fr: "Français",
  de: "Allemand",
};

/**
 * Flux affichés : ceux de l'état choisi dont le code, l'éditeur, l'adresse ou un instrument
 * contient le texte cherché (sans tenir compte des accents ni des majuscules).
 */
export function filterFeeds(
  feeds: NewsFeedResponse[],
  query: string,
  status: StatusFilter,
): NewsFeedResponse[] {
  const needle = normalizeForSearch(query);
  return feeds.filter((feed) => {
    if (!matchesStatus(feed.isActive, status)) {
      return false;
    }
    if (needle === "") {
      return true;
    }
    return [feed.code, feed.publisher, feed.url, ...feed.symbols].some((text) =>
      normalizeForSearch(text).includes(needle),
    );
  });
}
