import { formatDateTime } from "@/shared/i18n/format";
import {
  AssetClass,
  FeedLanguage,
  type NewsArticleResponse,
  type NewsTheme,
  type NewsZone,
} from "@/shared/lib/api/generated/market-engine";

/** Thèmes des flux d'actualités (ADR-011). */
export const NEWS_THEME_LABELS: Record<NewsTheme, string> = {
  MARKETS: "Marchés",
  ECONOMY: "Économie",
  COMPANIES: "Entreprises",
  COMMODITIES: "Matières premières",
  CURRENCIES: "Devises",
  CENTRAL_BANKS: "Banques centrales",
  AFRICA: "Afrique",
  TUNISIA: "Tunisie",
};

/** Zones monétaires dont parlent des flux : banques centrales suivies, et la Tunisie. */
export const NEWS_ZONE_LABELS: Record<NewsZone, string> = {
  US: "États-Unis",
  EA: "Zone euro",
  GB: "Royaume-Uni",
  JP: "Japon",
  CH: "Suisse",
  CA: "Canada",
  TN: "Tunisie",
};

/** Langues des titres (ISO 639-1). */
const LANGUAGE_LABELS: Record<string, string> = {
  en: "anglais",
  fr: "français",
  de: "allemand",
};

export function languageLabel(language: string): string {
  return LANGUAGE_LABELS[language] ?? language;
}

/** Ce que le lecteur a choisi ; une valeur vide ne filtre rien. */
export interface NewsFilterValues {
  source: string;
  language: FeedLanguage | "";
  assetClass: AssetClass | "";
  symbol: string;
}

/** Valeur d'une liste déroulante → langue connue, ou aucun filtre. */
export function toFeedLanguage(value: string): FeedLanguage | "" {
  return Object.values(FeedLanguage).find((language) => language === value) ?? "";
}

/** Valeur d'une liste déroulante → classe d'actifs connue, ou aucun filtre. */
export function toAssetClass(value: string): AssetClass | "" {
  return Object.values(AssetClass).find((assetClass) => assetClass === value) ?? "";
}

export const NO_NEWS_FILTER: NewsFilterValues = {
  source: "",
  language: "",
  assetClass: "",
  symbol: "",
};

export function hasNewsFilter(filters: NewsFilterValues): boolean {
  return Object.values(filters).some((value) => value !== "");
}

/** « À retenir » d'un fil d'actualités : l'éditeur et la date du titre le plus récent. */
export function newsTakeaway(articles: NewsArticleResponse[], timezone: string): string | null {
  const [latest] = articles;
  if (latest === undefined) {
    return null;
  }
  return `le plus récent vient de ${latest.publisher}, publié le ${formatDateTime(latest.publishedAt, timezone)}.`;
}
