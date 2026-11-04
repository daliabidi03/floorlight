import { Link } from "react-router";

import { NewsArticleItem } from "@/features/markets/components/NewsArticleItem";
import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { usePositionNews } from "@/features/markets/hooks/useNews";
import { usePortfolioPositions } from "@/features/portfolios/hooks/usePortfolios";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { heldSymbolsOf, positionNewsTakeaway } from "../utils/dashboard-text";

/**
 * Actualités des positions (UI-02, UI-06, ADR-013 D6) : les titres récents qui concernent un
 * instrument détenu, avec ceux qu'ils concernent ; lien vers l'article d'origine, jamais son texte.
 */
export function PositionNewsWidget({ portfolioId, title }: { portfolioId: string; title: string }) {
  const positions = usePortfolioPositions(portfolioId, "OPEN");
  const held = positions.positions?.map((position) => position.symbol) ?? [];
  const news = usePositionNews(held);
  const timezone = usePreferencesStore((state) => state.timezone);
  const failure = positions.error ?? news.error;
  const problem = failure === null ? null : toProblem(failure);
  const isLoading = positions.isLoading || news.isLoading;
  const takeaway = positionNewsTakeaway(news.articles, held, timezone);
  return (
    <Card
      title={title}
      description="Les derniers titres qui citent un instrument que vous détenez, avec leur source."
      actions={
        <Link to="/markets" className="text-sm font-medium text-accent-text underline">
          Toute l'actualité
        </Link>
      }
    >
      {isLoading && problem === null && (
        <div aria-busy="true">
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          title="Actualités indisponibles"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={() => {
            positions.retry();
            news.retry();
          }}
        />
      )}
      {!isLoading && problem === null && held.length === 0 && (
        <EmptyState
          title="Aucune position ouverte"
          isCompact
          description="Les titres qui concernent vos instruments apparaîtront ici dès votre premier achat."
        />
      )}
      {!isLoading && problem === null && held.length > 0 && news.articles.length === 0 && (
        <EmptyState
          title="Aucun titre récent sur vos positions"
          isCompact
          description="Les flux sont lus toutes les 15 minutes : un titre qui cite un de vos instruments apparaîtra ici."
        />
      )}
      {news.articles.length > 0 && (
        <>
          <ul aria-label={title} className="flex flex-col divide-y divide-border">
            {news.articles.map((article) => (
              <NewsArticleItem
                key={article.link}
                article={article}
                timezone={timezone}
                concerns={heldSymbolsOf(article, held)}
              />
            ))}
          </ul>
          {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
          <SourcesLine sources={news.sources} timezone={timezone} />
        </>
      )}
    </Card>
  );
}
