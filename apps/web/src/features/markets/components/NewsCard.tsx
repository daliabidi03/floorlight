import { useState } from "react";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { useNow } from "@/shared/lib/use-now";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { MAX_NEWS_COUNT, NEWS_COUNT, useNews } from "../hooks/useNews";
import {
  groupNewsByDay,
  hasNewsFilter,
  type NewsFilterValues,
  NO_NEWS_FILTER,
  newsTakeaway,
} from "../utils/news";
import { NewsArticleItem } from "./NewsArticleItem";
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

/** Le texte cherché part au serveur 250 ms après la dernière touche, pas à chaque lettre. */
const TITLE_DELAY_MS = 250;
/** « Aujourd'hui » et « Hier » suivent l'horloge : relue chaque minute. */
const ONE_MINUTE_MS = 60_000;

/**
 * Fil d'actualités (UI-06, OBJ-03, ADR-011) : titres, éditeurs, dates, thèmes et langues, avec
 * un lien vers l'article d'origine et la mention exigée par l'éditeur, groupés par jour ; chaque
 * titre mène aux instruments qu'il cite (ADR-022 D10). Le texte des articles n'est jamais repris
 * (CLAUDE.md §10).
 */
export function NewsCard({ title, description, symbol, filterInstruments }: NewsCardProps) {
  const [filters, setFilters] = useState<NewsFilterValues>(NO_NEWS_FILTER);
  const [limit, setLimit] = useState(NEWS_COUNT);
  const sentTitle = useDebouncedValue(filters.title, TITLE_DELAY_MS);
  const news = useNews(
    symbol === undefined
      ? { ...filters, title: sentTitle }
      : { ...NO_NEWS_FILTER, symbols: [symbol] },
    limit,
  );
  const isFiltered = symbol === undefined && hasNewsFilter(filters);
  const timezone = usePreferencesStore((state) => state.timezone);
  const now = useNow(ONE_MINUTE_MS);
  const problem = news.error === null ? null : toProblem(news.error);
  const days = groupNewsByDay(news.articles, timezone, now);
  const hasMore = news.articles.length === limit && limit < MAX_NEWS_COUNT;
  return (
    <Card title={title} description={description}>
      {filterInstruments !== undefined && (
        <NewsFilters
          filters={filters}
          onChange={(next) => {
            setFilters(next);
            setLimit(NEWS_COUNT);
          }}
          instruments={filterInstruments}
          articleCount={news.isLoading ? null : news.articles.length}
        />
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
              ? "Élargissez la recherche : un autre mot, une période plus longue, une autre source, toutes les langues ou toutes les classes d'actifs."
              : "Les flux sont lus toutes les 15 minutes : les titres apparaîtront après la prochaine collecte."
          }
        />
      )}
      {news.articles.length > 0 && (
        <>
          <div aria-busy={news.isRefreshing} className="flex flex-col gap-4">
            {days.map((day) => (
              <div key={day.day}>
                <h3 className="mb-2 font-numeric text-xs font-normal tracking-widest text-text-muted uppercase">
                  {day.label}
                </h3>
                <ul
                  aria-label={`${title}, ${day.label}`}
                  className="flex flex-col divide-y divide-border"
                >
                  {day.articles.map((article) => (
                    <NewsArticleItem key={article.link} article={article} timezone={timezone} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {hasMore && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setLimit((current) => Math.min(current + NEWS_COUNT, MAX_NEWS_COUNT));
              }}
            >
              Voir plus de titres
            </Button>
          )}
          <TakeawayLine>{newsTakeaway(news.articles, timezone)}</TakeawayLine>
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
