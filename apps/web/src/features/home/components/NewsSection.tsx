import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { formatDateTime, formatRelativeTime } from "@/shared/i18n/format";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { useNow } from "@/shared/lib/use-now";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SectionTitle } from "@/shared/ui/SectionTitle";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePublicNews } from "../hooks/usePublicFacts";

type NewsFilter = "ALL" | AssetClass;

const FILTERS: { value: NewsFilter; label: string }[] = [
  { value: "ALL", label: "Toutes" },
  { value: "EQUITY", label: "Actions" },
  { value: "FOREX", label: "Devises" },
  { value: "COMMODITY", label: "Matières premières" },
  { value: "BOND", label: "Obligations" },
];
const ONE_MINUTE_MS = 60_000;
const ARTICLE_SKELETONS = 6;

/**
 * « Actualités » de la page d'accueil (refonte 2) : les derniers titres en grille de trois
 * colonnes, « il y a N minutes · source », puis le titre, qui mène à l'article chez l'éditeur ;
 * filtrables par classe d'actifs. Titres, sources et liens seulement, jamais le texte (CLAUDE.md §10).
 */
export function NewsSection() {
  const [filter, setFilter] = useState<NewsFilter>("ALL");
  const { articles, lastCollectedAt, isLoading, error, retry } = usePublicNews(
    filter === "ALL" ? null : filter,
  );
  const now = useNow(ONE_MINUTE_MS);
  return (
    <section aria-labelledby="actualites" className="flex flex-col gap-5">
      <SectionTitle
        id="actualites"
        title="Actualités"
        to="/markets#actualites"
        description="Les titres des flux publics de la presse financière et des banques centrales, avec leur source."
        actions={
          <SegmentedControl
            label="Actualités affichées"
            value={filter}
            onChange={setFilter}
            options={FILTERS}
          />
        }
      />
      {error !== null && articles.length === 0 ? (
        <ErrorState message="Les actualités n'ont pas pu être lues." onRetry={retry} />
      ) : isLoading ? (
        <ul
          aria-hidden="true"
          className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3"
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
        <ul className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <li key={article.link} className="flex flex-col gap-1.5">
              <p className="text-xs text-text-muted">
                <time dateTime={article.publishedAt} title={formatDateTime(article.publishedAt)}>
                  {formatRelativeTime(article.publishedAt, now)}
                </time>{" "}
                · {article.publisher}
              </p>
              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                lang={article.language}
                className="group inline-flex items-start gap-1 font-medium text-text hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="line-clamp-3">{article.title}</span>
                <ExternalLink aria-hidden="true" className="mt-1 size-3 shrink-0 opacity-60" />
                <span className="sr-only"> (nouvel onglet)</span>
              </a>
              {article.symbols.length > 0 && (
                <p className="flex flex-wrap gap-1">
                  {article.symbols.slice(0, 4).map((symbol) => (
                    <Link
                      key={symbol}
                      to={`/markets/${encodeURIComponent(symbol)}`}
                      className="inline-flex min-h-6 items-center rounded-field border border-border px-1.5 font-numeric text-[11px] text-text-muted hover:text-text"
                    >
                      {symbol}
                    </Link>
                  ))}
                </p>
              )}
              <p className="text-[11px] text-text-muted">{article.attribution}</p>
            </li>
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
