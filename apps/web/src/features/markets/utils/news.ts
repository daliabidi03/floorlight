import { formatDateTime, formatDayWithWeekday, isoDayIn } from "@/shared/i18n/format";
import {
  AssetClass,
  FeedLanguage,
  type NewsArticleResponse,
  NewsPeriod,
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
  period: NewsPeriod | "";
  /** Texte cherché dans les titres, sans casse ni accents (ADR-022 D10). */
  title: string;
}

/** Périodes glissantes du fil, de la plus courte à la plus longue. */
export const NEWS_PERIOD_LABELS: Record<NewsPeriod, string> = {
  DAY: "24 h",
  WEEK: "7 jours",
  MONTH: "30 jours",
};

/** Valeur d'un choix → période connue, ou aucun filtre. */
export function toNewsPeriod(value: string): NewsPeriod | "" {
  return Object.values(NewsPeriod).find((period) => period === value) ?? "";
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
  period: "",
  title: "",
};

export function hasNewsFilter(filters: NewsFilterValues): boolean {
  const { title, ...choices } = filters;
  return title.trim() !== "" || Object.values(choices).some((value) => value !== "");
}

/** Les titres d'un jour de publication, dans le fuseau du lecteur. */
export interface NewsDay {
  day: string;
  label: string;
  articles: NewsArticleResponse[];
}

function previousDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Les titres groupés par jour, du plus récent au plus ancien (ADR-022 D10) : « Aujourd'hui »,
 * « Hier », puis « jeudi 29/10/2026 ». Les jours suivent le fuseau du lecteur.
 */
export function groupNewsByDay(
  articles: NewsArticleResponse[],
  timeZone: string,
  now: Date,
): NewsDay[] {
  const today = isoDayIn(now, timeZone);
  const yesterday = previousDay(today);
  const days: NewsDay[] = [];
  for (const article of articles) {
    const day = isoDayIn(article.publishedAt, timeZone);
    const last = days.at(-1);
    if (last?.day === day) {
      last.articles.push(article);
    } else {
      const label =
        day === today ? "Aujourd'hui" : day === yesterday ? "Hier" : formatDayWithWeekday(day);
      days.push({ day, label, articles: [article] });
    }
  }
  return days;
}

/** « À retenir » d'un fil d'actualités : l'éditeur et la date du titre le plus récent. */
export function newsTakeaway(articles: NewsArticleResponse[], timezone: string): string | null {
  const [latest] = articles;
  if (latest === undefined) {
    return null;
  }
  return `le plus récent vient de ${latest.publisher}, publié le ${formatDateTime(latest.publishedAt, timezone)}.`;
}
