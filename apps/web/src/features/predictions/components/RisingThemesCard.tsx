import { formatDate, formatNumber } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useSentimentThemes } from "../hooks/useSentiment";
import { formatArticleCount, formatSentiment } from "../utils/sentiment-text";

const LIFT_DIGITS = 1;

/** Les thèmes en hausse (IA-SNT-02) : les mots des titres qui reviennent plus que d'habitude. */
export function RisingThemesCard() {
  const { themes, isLoading, problem, retry } = useSentimentThemes();
  return (
    <Card
      title="Thèmes en hausse"
      description="Les mots qui reviennent plus souvent cette semaine que les quatre semaines d'avant."
      actions={<InfoBubble code="rising-theme" label="Thème en hausse" />}
    >
      {isLoading && <Skeleton className="h-32 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {themes !== null && themes.themes.length === 0 && (
        <EmptyState
          title="Aucun thème ne ressort"
          description="Il faut qu'un même mot revienne dans au moins trois titres analysés de la semaine."
        />
      )}
      {themes !== null && themes.themes.length > 0 && (
        <div className="flex flex-col gap-3">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {themes.themes.map((theme) => (
              <li
                key={theme.word}
                className="flex items-baseline justify-between gap-3 rounded-field border border-border px-3 py-2"
              >
                <span className="font-medium text-text">{theme.word}</span>
                <span className="text-sm text-text-muted">
                  {formatArticleCount(theme.recentArticles)} titres, ×
                  {formatNumber(String(theme.lift), LIFT_DIGITS)}, ton{" "}
                  {formatSentiment(theme.meanScore)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-text-muted">
            {themes.method} : {formatArticleCount(themes.recentArticles)} titres depuis le{" "}
            {formatDate(themes.firstRecentDay)}, {formatArticleCount(themes.previousArticles)}{" "}
            avant.
          </p>
          <p className="text-sm text-text-muted">{themes.credit}.</p>
        </div>
      )}
    </Card>
  );
}
