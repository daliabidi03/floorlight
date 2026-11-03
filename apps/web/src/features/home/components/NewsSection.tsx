import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { sourceGroupAnchor } from "@/features/sources/utils/source-groups";
import { formatDateTime, formatRelativeTime } from "@/shared/i18n/format";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { useNow } from "@/shared/lib/use-now";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { SectionTitle } from "@/shared/ui/SectionTitle";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceLink } from "@/shared/ui/SourceLink";

import { usePublicNews } from "../hooks/usePublicFacts";

/** Les classes d'actifs qui ont des titres d'actualité ; « Toutes » en tête. */
const FILTERS: { value: AssetClass; label: string }[] = [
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
  const [filter, setFilter] = useState<AssetClass | null>(null);
  const { articles, lastCollectedAt, isLoading, error, retry } = usePublicNews(filter);
  const now = useNow(ONE_MINUTE_MS);
  return (
    <section aria-labelledby="actualites" className="flex flex-col gap-5">
      <SectionTitle
        id="actualites"
        title="Actualités"
        to="/markets#actualites"
        description="Les derniers titres de la presse financière et des banques centrales."
        actions={
          // Les mêmes pilules que les autres filtres du site (critique de design, passe 3)
          <FilterPills<AssetClass>
            label="Actualités affichées"
            value={filter}
            allOption={{ label: "Toutes", count: null }}
            options={FILTERS.map((option) => ({ ...option, count: null }))}
            onChange={setFilter}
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
        // Sur un téléphone, les quatre derniers titres suffisent : la suite est sur « Marchés »
        <ul className="grid grid-cols-1 gap-x-8 gap-y-6 max-md:[&>li:nth-child(n+5)]:hidden md:grid-cols-2 lg:grid-cols-3">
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
              {/* L'attribution exigée par le flux, quand elle dit plus que l'éditeur déjà nommé */}
              {article.attribution !== article.publisher && (
                <p className="text-[11px] text-text-muted">{article.attribution}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {lastCollectedAt !== null && (
        <p className="text-xs text-text-muted">
          Flux lus pour la dernière fois le {formatDateTime(lastCollectedAt)}.{" "}
          <SourceLink
            href={`/sources#${sourceGroupAnchor("RSS")}`}
            sourceName="flux d'actualités cités"
          />
        </p>
      )}
    </section>
  );
}
