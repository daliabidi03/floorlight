import { useState } from "react";

import { useFollowedAiJob } from "@/features/admin/hooks/useFollowedAiJob";
import { useStartTraining } from "@/features/admin/hooks/useTrendModels";
import { InstrumentChoice } from "@/features/strategies/components/InstrumentChoice";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { TermLabel } from "@/shared/ui/TermLabel";

/** Tous les instruments peuvent recevoir une prévision, indices compris (ils se suivent). */
const ALL_CLASSES = ["EQUITY", "BOND", "COMMODITY", "FOREX", "INDEX"] as const;

/**
 * Entraîner une nouvelle version pour un instrument (ADM-07) : quatre modèles comparés en
 * validation walk-forward, suivis en direct. La première version d'un instrument devient active ;
 * les suivantes attendent qu'un administrateur les active.
 */
export function TrendTrainingCard() {
  const [symbol, setSymbol] = useState("");
  const { start, isStarting, problem, jobId, refreshModels } = useStartTraining();
  const { job, cancel, isCancelling } = useFollowedAiJob(jobId, refreshModels);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");

  return (
    <Card
      title="Entraîner une nouvelle version"
      description="Référence naïve, ARIMA, XGBoost et LSTM sont comparés sur cinq ans de séances au plus ; le meilleur modèle appris est retenu."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (symbol !== "") {
            start(symbol);
          }
        }}
      >
        <InstrumentChoice
          symbol={symbol}
          onChoose={setSymbol}
          assetClasses={ALL_CLASSES}
          searchTitle="Choisir l'instrument à modéliser"
          emptyMessage="Aucun instrument ne correspond. Essayez un symbole (KO) ou un nom."
        />
        <p className="text-sm text-text-muted">
          Chaque modèle apprend sur le passé puis prédit les séances suivantes, sans jamais les voir
          avant : <TermLabel label="validation walk-forward" code="walk-forward" />. Comptez une à
          trois minutes.
        </p>
        <div>
          <Button type="submit" disabled={symbol === "" || isStarting || isRunning}>
            {isStarting ? "Envoi…" : "Lancer l'entraînement"}
          </Button>
        </div>
        {problem !== null && (
          <Notice tone="error" title="Entraînement refusé">
            {problem.detail}
          </Notice>
        )}
        {job !== null && (
          <JobProgress
            title={`Entraînement des modèles de ${symbol}`}
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
      </form>
    </Card>
  );
}
