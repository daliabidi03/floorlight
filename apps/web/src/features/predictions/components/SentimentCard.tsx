import { formatDate } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useInstrumentSentiment } from "../hooks/useSentiment";
import { formatSentiment, sentimentSummary } from "../utils/sentiment-text";
import { SentimentArticleList } from "./SentimentArticleList";

/** Un seul jour ne fait pas une courbe. */
const MIN_DAYS_FOR_CURVE = 2;

/**
 * Ce que disent les actualités d'un instrument (IA-SNT-01) : le sentiment des titres, jour par
 * jour, et les derniers titres. Un score de titre va de -1 à +1 ; seuls les titres sont lus.
 */
export function SentimentCard({ symbol }: { symbol: string }) {
  const { sentiment, isLoading, problem, retry } = useInstrumentSentiment(symbol);
  const hasNews = sentiment !== null && sentiment.days.length > 0;
  return (
    <Card
      title="Ce que disent les actualités"
      description="Le ton des titres sur 90 jours : positif, neutre ou négatif, de -1 à +1."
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
          title="Pas de titre analysé pour cet instrument"
          description="Le sentiment apparaît quand une actualité cite cet instrument et qu'une analyse a été lancée."
        />
      )}
      {sentiment !== null && hasNews && (
        <div className="flex flex-col gap-4">
          <TakeawayLine>{sentimentSummary(sentiment.days)}</TakeawayLine>
          {sentiment.days.length >= MIN_DAYS_FOR_CURVE && (
            <LineChart
              label={`Sentiment des actualités de ${symbol}, jour par jour`}
              dates={sentiment.days.map((day) => day.day)}
              series={[
                {
                  key: "score",
                  label: "Moyenne du jour",
                  values: sentiment.days.map((day) => day.score),
                },
              ]}
              formatValue={formatSentiment}
              formatAxisValue={formatSentiment}
              formatAxisDate={formatDate}
              formatDate={formatDate}
            />
          )}
          {sentiment.latest.length > 0 && <SentimentArticleList articles={sentiment.latest} />}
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
