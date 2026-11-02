import { NEWS_ZONE_LABELS } from "@/features/markets/utils/news";
import {
  type FeedLanguage,
  type NewsFeedResponse,
  NewsZone,
} from "@/shared/lib/api/generated/market-engine";
import { normalizeForSearch } from "@/shared/lib/search-text";

import { type StatusFilter, matchesStatus } from "./status-filter";

export const LANGUAGE_LABELS: Record<FeedLanguage, string> = {
  en: "Anglais",
  fr: "Français",
  de: "Allemand",
};

/** Ce que couvre un flux : le fil général (ni zone ni instrument), des instruments, ou une zone. */
export type FeedSubject = "" | "GENERAL" | "INSTRUMENTS" | NewsZone;

const SUBJECT_LABELS: Record<"GENERAL" | "INSTRUMENTS", string> = {
  GENERAL: "Fil général",
  INSTRUMENTS: "Instruments précis",
};

export interface FeedFilters {
  query: string;
  status: StatusFilter;
  language: FeedLanguage | "";
  subject: FeedSubject;
  /** Seulement les flux dont la dernière lecture a échoué. */
  isFailingOnly: boolean;
}

export const NO_FEED_FILTERS: FeedFilters = {
  query: "",
  status: "active",
  language: "",
  subject: "",
  isFailingOnly: false,
};

export function subjectLabel(subject: Exclude<FeedSubject, "">): string {
  return subject === "GENERAL" || subject === "INSTRUMENTS"
    ? SUBJECT_LABELS[subject]
    : NEWS_ZONE_LABELS[subject];
}

export function toFeedSubject(value: string): FeedSubject {
  if (value === "GENERAL" || value === "INSTRUMENTS") {
    return value;
  }
  return Object.values(NewsZone).find((zone) => zone === value) ?? "";
}

function matchesSubject(feed: NewsFeedResponse, subject: FeedSubject): boolean {
  switch (subject) {
    case "":
      return true;
    case "GENERAL":
      return feed.zones.length === 0 && feed.symbols.length === 0;
    case "INSTRUMENTS":
      return feed.symbols.length > 0;
    default:
      return feed.zones.includes(subject);
  }
}

/** Le texte cherché : code, éditeur, adresse, instruments, mais aussi zone et langue en clair. */
function searchableTexts(feed: NewsFeedResponse): string[] {
  return [
    feed.code,
    feed.publisher,
    feed.url,
    ...feed.symbols,
    ...feed.zones.map((zone) => NEWS_ZONE_LABELS[zone]),
    LANGUAGE_LABELS[feed.language],
  ];
}

/**
 * Flux affichés : ceux de l'état choisi qui passent les filtres de la fenêtre et dont un texte
 * contient le texte cherché (sans tenir compte des accents ni des majuscules) : « tunisie »,
 * « anglais » ou « KO » trouvent aussi les flux qui les concernent.
 */
export function filterFeeds(feeds: NewsFeedResponse[], filters: FeedFilters): NewsFeedResponse[] {
  const needle = normalizeForSearch(filters.query.trim());
  return feeds.filter(
    (feed) =>
      matchesStatus(feed.isActive, filters.status) &&
      (filters.language === "" || feed.language === filters.language) &&
      matchesSubject(feed, filters.subject) &&
      (!filters.isFailingOnly || feed.lastError !== null) &&
      (needle === "" ||
        searchableTexts(feed).some((text) => normalizeForSearch(text).includes(needle))),
  );
}

/** Nombre de filtres choisis dans la fenêtre « Filtres » (la recherche et l'état restent dehors). */
export function feedFilterCount(filters: FeedFilters): number {
  return (
    (filters.language === "" ? 0 : 1) +
    (filters.subject === "" ? 0 : 1) +
    (filters.isFailingOnly ? 1 : 0)
  );
}

export function withoutFeedDialogFilters(filters: FeedFilters): FeedFilters {
  return { ...filters, language: "", subject: "", isFailingOnly: false };
}

/** Les filtres actifs en pastilles, chacune avec les filtres qui restent une fois retirée. */
export function feedChips(
  filters: FeedFilters,
): { key: string; label: string; without: FeedFilters }[] {
  const query = filters.query.trim();
  return [
    ...(query === ""
      ? []
      : [{ key: "query", label: `« ${query} »`, without: { ...filters, query: "" } }]),
    ...(filters.language === ""
      ? []
      : [
          {
            key: "language",
            label: LANGUAGE_LABELS[filters.language],
            without: { ...filters, language: "" as const },
          },
        ]),
    ...(filters.subject === ""
      ? []
      : [
          {
            key: "subject",
            label: subjectLabel(filters.subject),
            without: { ...filters, subject: "" as const },
          },
        ]),
    ...(filters.isFailingOnly
      ? [
          {
            key: "failing",
            label: "Lecture en erreur",
            without: { ...filters, isFailingOnly: false },
          },
        ]
      : []),
  ];
}

/**
 * Sujets proposés dans la fenêtre : fil général, instruments précis, puis les zones des flux
 * existants, dans l'ordre alphabétique de leur nom.
 */
export function subjectChoices(feeds: NewsFeedResponse[]): Exclude<FeedSubject, "">[] {
  const zones = [...new Set(feeds.flatMap((feed) => feed.zones))].sort((first, second) =>
    NEWS_ZONE_LABELS[first].localeCompare(NEWS_ZONE_LABELS[second], "fr"),
  );
  return ["GENERAL", "INSTRUMENTS", ...zones];
}
