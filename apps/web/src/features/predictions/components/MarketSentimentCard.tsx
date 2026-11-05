import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useMarketSentiment } from "../hooks/useSentiment";
import { sentimentSummary } from "../utils/sentiment-text";
import { SentimentCurve } from "./SentimentCurve";

/** L'évolution du sentiment de tout le marché (IA-SNT-02) : tous les titres, jour par jour. */
export function MarketSentimentCard() {
  const { sentiment, isLoading, problem, retry } = useMarketSentiment();
  const hasNews = sentiment !== null && sentiment.days.length > 0;
  return (
    <Card
      title="Sentiment du marché"
      description="Le ton de tous les titres analysés sur 90 jours, en moyenne glissante sur 7 jours."
      actions={<InfoBubble code="news-sentiment" label="Sentiment des actualités" />}
    >
      {isLoading && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {sentiment !== null && !hasNews && (
        <EmptyState
          title="Pas encore de titre analysé"
          description="La courbe apparaît après la première analyse, lancée depuis Modèles d'IA."
        />
      )}
      {sentiment !== null && hasNews && (
        <div className="flex flex-col gap-4">
          <TakeawayLine>{sentimentSummary(sentiment.days)}</TakeawayLine>
          <SentimentCurve label="Sentiment du marché, jour par jour" days={sentiment.days} />
          <p className="text-sm text-text-muted">{sentiment.method}.</p>
          <p className="text-sm text-text-muted">{sentiment.credit}.</p>
          <p role="note" className="text-sm font-medium text-warning-text">
            {sentiment.disclaimer}
          </p>
        </div>
      )}
    </Card>
  );
}
