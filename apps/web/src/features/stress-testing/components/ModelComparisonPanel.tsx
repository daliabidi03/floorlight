import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type {
  ModelScoresResponse,
  TargetComparisonResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useFollowedRiskJob } from "../hooks/useFollowedRiskJob";
import { useModelComparison, useStartComparison } from "../hooks/useModelComparison";
import { comparisonSentence } from "../utils/model-text";

const SCORE_DIGITS = 3;
const SHOWN_FACTORS = 5;

function TargetComparisonCard({ target }: { target: TargetComparisonResponse }) {
  return (
    <Card title={target.label}>
      <div className="flex flex-col gap-4">
        <TakeawayLine>{comparisonSentence(target)}</TakeawayLine>
        <DataTable<ModelScoresResponse>
          caption={`Mesures des modèles : ${target.label}`}
          rows={target.scores}
          getRowId={(score) => score.family}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            { key: "label", header: "Modèle", render: (score) => score.label },
            {
              key: "rmse",
              header: "RMSE (points)",
              isNumeric: true,
              render: (score) => formatNumber(score.rmse, SCORE_DIGITS),
            },
            {
              key: "mae",
              header: "MAE (points)",
              isNumeric: true,
              render: (score) => formatNumber(score.mae, SCORE_DIGITS),
            },
            {
              key: "r2",
              header: "R²",
              isNumeric: true,
              render: (score) => formatNumber(score.r2, SCORE_DIGITS),
            },
          ]}
        />
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-text">Ce qui pèse dans la forêt aléatoire</h3>
          <HorizontalBars
            label={`Importance des variables : ${target.label}`}
            bars={target.importance.slice(0, SHOWN_FACTORS).map((item) => ({
              key: item.feature,
              label: item.label,
              value: item.importance,
              valueText: formatNumber(item.importance, SCORE_DIGITS),
            }))}
          />
        </div>
      </div>
    </Card>
  );
}

/** Trois familles de modèles, jugées sur la crise de 2008 (ST-MDL-07). */
export function ModelComparisonPanel() {
  const { comparison, isLoading, problem, retry } = useModelComparison();
  const starting = useStartComparison();
  const { job, cancel, isCancelling } = useFollowedRiskJob(starting.jobId, starting.refresh);
  const timezone = usePreferencesStore((state) => state.timezone);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Comparer les modèles"
        description="Apprentissage jusqu'en 2006, test sur 2007 à 2010 : une crise qu'aucun modèle n'a vue."
      >
        <div className="flex flex-col gap-4">
          <div>
            <Button onClick={starting.start} disabled={starting.isStarting || isRunning}>
              {starting.isStarting ? "Envoi…" : "Comparer les modèles"}
            </Button>
          </div>
          {starting.problem !== null && (
            <Notice tone="error" title="Comparaison refusée">
              {starting.problem.detail}
            </Notice>
          )}
          {job !== null && job.status !== "SUCCEEDED" && (
            <JobProgress
              title="Comparaison des modèles"
              status={job.status}
              progress={job.progress}
              message={job.message}
              error={job.error}
              onCancel={cancel}
              isCancelling={isCancelling}
            />
          )}
        </div>
      </Card>
      {comparison?.targets.map((target) => (
        <TargetComparisonCard key={target.target} target={target} />
      ))}
      {comparison !== null && (
        <MoreDetails label="Méthode">
          <p className="text-sm text-text-muted">{comparison.method}</p>
          <p className="text-sm text-text-muted">
            Comparaison du {formatDateTime(comparison.computedAt, timezone)}, sur{" "}
            {String(comparison.trainRows)} lignes d'apprentissage et {String(comparison.testRows)}{" "}
            de test. Graine {String(comparison.seed)}, exécution MLflow {comparison.mlflowRunId}.
          </p>
        </MoreDetails>
      )}
      {comparison === null && !isLoading && problem === null && (
        <EmptyState
          title="Pas encore de comparaison"
          description="Lancez la comparaison : elle prend quelques secondes."
        />
      )}
      {isLoading && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
    </div>
  );
}
