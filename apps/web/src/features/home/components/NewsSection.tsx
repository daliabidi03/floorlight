import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { formatDateTime, formatRelativeTime } from "@/shared/i18n/format";
import type { AssetClass, NewsArticleResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useNow } from "@/shared/lib/use-now";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceHint } from "@/shared/ui/SourceHint";

import { usePublicNews } from "../hooks/usePublicFacts";
import { articleProvenance } from "../utils/provenance";
import { RESERVED_HEIGHTS } from "../utils/reserved-heights";
import { HomeSectionTitle } from "./HomeSectionTitle";

/** Les classes d'actifs qui ont des titres d'actualité ; « Toutes » en tête. */
const FILTERS: { value: AssetClass; label: string }[] = [
  { value: "EQUITY", label: "Actions" },
  { value: "FOREX", label: "Devises" },
  { value: "COMMODITY", label: "Matières premières" },
  { value: "BOND", label: "Obligations" },
];
const ONE_MINUTE_MS = 60_000;
const ARTICLE_SKELETONS = 7;

/**
 * Les titres du jour (ADR-033 D1) : le plus récent en grand, les suivants en liste ; chacun mène à
 * l'article chez son éditeur et montre sa fiche de source. Filtrables par classe d'actifs. Titres,
 * sources et liens seulement, jamais le texte (CLAUDE.md §10).
 */
export function NewsSection() {
  const [filter, setFilter] = useState<AssetClass | null>(null);
  const { articles, lastCollectedAt, isLoading, error, retry } = usePublicNews(filter);
  const now = useNow(ONE_MINUTE_MS);
  return (
    <section
      aria-labelledby="actualites"
      className={classNames(
        "mx-auto flex max-w-[1500px] flex-col gap-8 px-4 py-20 md:px-8 md:py-28",
        RESERVED_HEIGHTS.news,
      )}
    >
      <HomeSectionTitle
        id="actualites"
        title="Les titres du jour."
        size="quiet"
        actions={
          // Les mêmes pilules que les autres filtres du site (critique de design, passe 3)
          <FilterPills<AssetClass>
            label="Actualités affichées"
            value={filter}
            allOption={{ label: "Toutes", count: null }}
            options={FILTERS.map((option) => ({ ...option, count: null }))}
            onChange={setFilter}
            hasCounts={false}
          />
        }
      />
      {error !== null && articles.length === 0 ? (
        <ErrorState message="Les actualités n'ont pas pu être lues." onRetry={retry} />
      ) : isLoading ? (
        <ul
          aria-hidden="true"
          className="grid grid-cols-1 gap-6 md:grid-cols-3 max-md:[&>li:nth-child(n+5)]:hidden"
        >
          {Array.from({ length: ARTICLE_SKELETONS }, (_, index) => (
            <li key={index}>
              <Skeleton className="h-20 w-full" />
            </li>
          ))}
        </ul>
      ) : articles.length === 0 ? (
        <p className="text-sm text-text-muted">
          Aucun titre pour cette classe d'actifs dans les derniers flux lus ; essayez « Toutes ».
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-3 max-md:[&>li:nth-child(n+5)]:hidden">
          {leadFirst(articles).map((article, index) => (
            <NewsItem
              key={article.link}
              article={article}
              collectedAt={lastCollectedAt}
              now={now}
              isLead={index === 0}
            />
          ))}
        </ul>
      )}
      {lastCollectedAt !== null && (
        <p className="text-xs text-text-muted">
          Flux lus pour la dernière fois le {formatDateTime(lastCollectedAt)}.
        </p>
      )}
    </section>
  );
}

/** En grand, le titre le plus récent qui cite un instrument : ici, on parle de marchés. */
function leadFirst(articles: NewsArticleResponse[]): NewsArticleResponse[] {
  const lead = articles.find((article) => article.symbols.length > 0);
  return lead === undefined ? articles : [lead, ...articles.filter((item) => item !== lead)];
}

function NewsItem({
  article,
  collectedAt,
  now,
  isLead,
}: {
  article: NewsArticleResponse;
  collectedAt: string | null;
  now: Date;
  isLead: boolean;
}) {
  return (
    <li
      className={classNames(
        "flex flex-col gap-1.5",
        isLead
          ? "border-b border-[var(--hairline)] pb-8 md:col-span-3"
          : "border-t border-[var(--hairline)] pt-4 first-of-type:border-0",
      )}
    >
      <p className="text-sm text-text-muted">
        <SourceHint provenance={articleProvenance(article, collectedAt)}>
          <time dateTime={article.publishedAt}>{formatRelativeTime(article.publishedAt, now)}</time>{" "}
          · {article.publisher}
        </SourceHint>
      </p>
      <a
        href={article.link}
        target="_blank"
        rel="noopener noreferrer"
        lang={article.language}
        className={classNames(
          "group inline-flex items-start gap-1 text-text hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          isLead
            ? "max-w-4xl font-display text-[clamp(1.5rem,2.6vw,2.25rem)] leading-[1.18] font-normal tracking-[-0.01em]"
            : "font-medium",
        )}
      >
        <span className={isLead ? "line-clamp-2" : "line-clamp-3"}>{article.title}</span>
        <ExternalLink aria-hidden="true" className="mt-1 size-3 shrink-0 opacity-60" />
        <span className="sr-only"> (nouvel onglet)</span>
      </a>
      {article.symbols.length > 0 && (
        <p className="flex flex-wrap gap-1">
          {article.symbols.slice(0, 4).map((symbol) => (
            <Link
              key={symbol}
              to={`/markets/${encodeURIComponent(symbol)}`}
              className="inline-flex min-h-6 items-center rounded-field border border-border px-1.5 font-numeric text-xs text-text-muted hover:text-text"
            >
              {symbol}
            </Link>
          ))}
        </p>
      )}
      {/* L'attribution exigée par le flux, quand elle dit plus que l'éditeur déjà nommé */}
      {article.attribution !== article.publisher && (
        <p className="text-xs text-text-muted">{article.attribution}</p>
      )}
    </li>
  );
}
