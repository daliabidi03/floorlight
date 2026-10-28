import type { FeedLanguage, NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";
import { normalizeForSearch } from "@/shared/lib/search-text";

export const LANGUAGE_LABELS: Record<FeedLanguage, string> = {
  en: "Anglais",
  fr: "Français",
  de: "Allemand",
};

export type FeedStatusFilter = "active" | "archived" | "all";

/**
 * Flux affichés : ceux de l'état choisi dont le code, l'éditeur, l'adresse ou un instrument
 * contient le texte cherché (sans tenir compte des accents ni des majuscules).
 */
export function filterFeeds(
  feeds: NewsFeedResponse[],
  query: string,
  status: FeedStatusFilter,
): NewsFeedResponse[] {
  const needle = normalizeForSearch(query);
  return feeds.filter((feed) => {
    const isShown = status === "all" || (status === "active" ? feed.isActive : !feed.isActive);
    if (!isShown) {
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
