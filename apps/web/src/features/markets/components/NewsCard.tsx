import { ExternalLink } from "lucide-react";
import { useState } from "react";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useNews } from "../hooks/useNews";
import {
  hasNewsFilter,
  languageLabel,
  NEWS_THEME_LABELS,
  type NewsFilterValues,
  NO_NEWS_FILTER,
} from "../utils/news";
import { NewsFilters } from "./NewsFilters";
import { SourcesLine } from "./SourcesLine";

interface NewsCardProps {
  title: string;
  description: string;
  /** Instrument dont on veut les actualités ; toutes les actualités sinon. */
  symbol?: string;
  /** Avec les instruments du catalogue : le lecteur filtre le fil (source, langue, classe…). */
  filterInstruments?: InstrumentSummary[];
}

/**
 * Fil d'actualités (UI-06, OBJ-03, ADR-011) : titres, éditeurs, dates, thèmes et langues, avec
 * un lien vers l'article d'origine et la mention exigée par l'éditeur. Le texte des articles
 * n'est jamais repris (CLAUDE.md §10).
 */
export function NewsCard({ title, description, symbol, filterInstruments }: NewsCardProps) {
  const [filters, setFilters] = useState<NewsFilterValues>(NO_NEWS_FILTER);
  const news = useNews(symbol === undefined ? filters : { ...NO_NEWS_FILTER, symbol });
  const isFiltered = symbol === undefined && hasNewsFilter(filters);
  const timezone = usePreferencesStore((state) => state.timezone);
  const problem = news.error === null ? null : toProblem(news.error);
  return (
    <Card title={title} description={description}>
      {filterInstruments !== undefined && (
        <NewsFilters filters={filters} onChange={setFilters} instruments={filterInstruments} />
      )}
      {news.isLoading && problem === null && (
        <div aria-busy="true">
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          title="Actualités indisponibles"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={news.retry}
        />
      )}
      {!news.isLoading && problem === null && news.articles.length === 0 && (
        <EmptyState
          title={
            isFiltered
              ? "Aucune actualité ne correspond à ces filtres"
              : "Aucune actualité pour l'instant"
          }
          description={
            isFiltered
              ? "Élargissez la recherche : une autre source, toutes les langues ou toutes les classes d'actifs."
              : "Les flux sont lus toutes les 15 minutes : les titres apparaîtront après la prochaine collecte."
          }
        />
      )}
      {news.articles.length > 0 && (
        <>
          <ul aria-label={title} className="flex flex-col divide-y divide-border">
            {news.articles.map((article) => (
              <li key={article.link} className="py-3 first:pt-0">
                <a
                  href={article.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  lang={article.language}
                  className="inline-flex items-start gap-1 font-medium text-text underline-offset-4 hover:underline"
                >
                  {article.title}
                  <ExternalLink size={14} aria-hidden="true" className="mt-1 shrink-0" />
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
                <p className="mt-1 text-xs text-text-muted">
                  {article.attribution} · {formatDateTime(article.publishedAt, timezone)} ·{" "}
                  {NEWS_THEME_LABELS[article.theme]} · en {languageLabel(article.language)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-text-muted">
            Titres et liens vers les articles d'origine, dans leur langue ; Floorlight n'en garde
            pas le texte. Flux lus toutes les 15 minutes
            {news.lastCollectedAt !== null &&
              `, dernière lecture le ${formatDateTime(news.lastCollectedAt, timezone)}`}
            .
          </p>
          <SourcesLine sources={news.sources} timezone={timezone} />
        </>
      )}
    </Card>
  );
}
