import { formatArticleCount } from "@/features/predictions/utils/sentiment-text";
import { formatDateTime, formatRate } from "@/shared/i18n/format";
import type { LanguageScoresResponse } from "@/shared/lib/api/generated/ai-service";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useFollowedAiJob } from "../hooks/useFollowedAiJob";
import { useSentimentStatus, useStartSentiment } from "../hooks/useSentimentAnalysis";

const LANGUAGE_LABELS: Record<string, string> = { en: "Anglais", fr: "Français" };
const PERCENT_DIGITS = 1;

function ScoresTable({ scores }: { scores: LanguageScoresResponse[] }) {
  return (
    <DataTable<LanguageScoresResponse>
      caption="Mesures du sentiment par langue"
      rows={scores}
      getRowId={(item) => item.language}
      emptyState={null}
      hasCardsOnPhone
      columns={[
        {
          key: "language",
          header: "Langue",
          render: (item) => LANGUAGE_LABELS[item.language] ?? item.language,
        },
        {
          key: "accuracy",
          header: "Exactitude",
          isNumeric: true,
          render: (item) => formatRate(item.accuracy, PERCENT_DIGITS),
        },
        {
          key: "baseline",
          header: "Référence",
          isNumeric: true,
          render: (item) => formatRate(item.baselineAccuracy, PERCENT_DIGITS),
        },
        { key: "note", header: "À savoir", render: (item) => item.note },
      ]}
    />
  );
}

/**
 * Le sentiment dans « Modèles IA » (ADM-07, IA-SNT-01) : lancer l'analyse des nouveaux titres, et
 * voir ce que valent les modèles, langue par langue, face à la classe majoritaire.
 */
export function SentimentAnalysisCard() {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { status, error, retry } = useSentimentStatus();
  const { start, isStarting, problem, jobId, refresh } = useStartSentiment();
  const { job, cancel, isCancelling } = useFollowedAiJob(jobId, refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const run = status?.latestRun ?? null;
  return (
    <Card
      title="Sentiment des actualités"
      description="FinBERT pour les titres en anglais, un classifieur appris sur un jeu traduit pour le français."
    >
      <div className="flex flex-col gap-4">
        <div>
          <Button
            disabled={isStarting || isRunning}
            onClick={() => {
              start();
            }}
          >
            {isStarting ? "Envoi…" : "Analyser les nouveaux titres"}
          </Button>
        </div>
        {problem !== null && (
          <Notice tone="error" title="Analyse refusée">
            {problem.detail}
          </Notice>
        )}
        {job !== null && (
          <JobProgress
            title="Analyse du sentiment"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {error !== null && (
          <ErrorState message="L'état de l'analyse est indisponible." onRetry={retry} />
        )}
        {error === null && status === null && <Skeleton className="h-24" />}
        {status !== null && run === null && (
          <p className="text-sm text-text-muted">Aucune analyse pour l'instant.</p>
        )}
        {status !== null && run !== null && (
          <>
            <p className="text-sm text-text-muted">
              {formatArticleCount(status.analysedArticles)} titres analysés ; dernière analyse le{" "}
              {formatDateTime(run.finishedAt, timezone)}.
            </p>
            <ScoresTable scores={run.scores} />
          </>
        )}
        {status !== null && <p className="text-sm text-text-muted">{status.credit}.</p>}
      </div>
    </Card>
  );
}
