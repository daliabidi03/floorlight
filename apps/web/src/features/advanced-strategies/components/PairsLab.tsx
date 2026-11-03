import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useFollowedJob } from "@/features/strategies/hooks/useFollowedJob";
import { getListPairsBacktestsQueryKey } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePairsBacktest } from "../hooks/usePairsBacktest";
import { useStartPairsBacktest } from "../hooks/useStartPairsBacktest";
import { PairsBacktestForm } from "./PairsBacktestForm";
import { PairsResult } from "./PairsResult";

const BACKTEST_PERMISSION = "strategy:run";
export const PAIRS_TAB = "paires";
const JOB_PARAMETER = "job";
const RESULT_PARAMETER = "resultat";

/**
 * Laboratoire du trading de paires (FOR-04) : un backtest en calcul long (ADR-002 D8), suivi en
 * direct puis rouvrable. L'adresse garde le job suivi (`?job=`), puis le résultat (`?resultat=`) :
 * un rechargement reprend où l'on en était, et « Mes analyses » y renvoie.
 */
export function PairsLab() {
  const { hasPermission } = useCurrentUser();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const jobId = params.get(JOB_PARAMETER);
  const resultId = params.get(RESULT_PARAMETER);
  const start = useStartPairsBacktest((startedJobId) => {
    setParams({ onglet: PAIRS_TAB, [JOB_PARAMETER]: startedJobId });
  });
  const followed = useFollowedJob(jobId);
  const result = usePairsBacktest(resultId);
  const finishedResultId = followed.job?.status === "SUCCEEDED" ? followed.job.resultId : null;

  // Le calcul fini : l'adresse passe au résultat, qui reste rouvrable depuis « Mes analyses »
  useEffect(() => {
    if (finishedResultId !== null) {
      setParams({ onglet: PAIRS_TAB, [RESULT_PARAMETER]: finishedResultId }, { replace: true });
      void queryClient.invalidateQueries({ queryKey: getListPairsBacktestsQueryKey() });
    }
  }, [finishedResultId, setParams, queryClient]);

  if (!hasPermission(BACKTEST_PERMISSION)) {
    return (
      <Notice tone="info" title="Pas de backtest pour votre rôle">
        Le trading de paires se teste par un backtest, réservé aux rôles qui testent des stratégies
        : trader, analyste et administrateur.
      </Notice>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <Card title="Paire à tester" headingLevel={2}>
        <PairsBacktestForm
          onSubmit={start.start}
          isStarting={start.isStarting}
          problem={start.problem}
        />
      </Card>
      {jobId !== null && followed.job !== null && (
        <Card>
          <JobProgress
            title="Backtest de paires"
            status={followed.job.status}
            progress={followed.job.progress}
            message={followed.job.message}
            error={followed.job.error}
            onCancel={followed.cancel}
            isCancelling={followed.isCancelling}
          />
        </Card>
      )}
      {jobId !== null && followed.job === null && followed.error !== null && (
        <ErrorState message="Ce calcul est introuvable ou n'est plus lisible." />
      )}
      {resultId !== null && result.backtest !== null && <PairsResult backtest={result.backtest} />}
      {resultId !== null && result.isLoading && <Skeleton className="h-96" />}
      {resultId !== null && result.error !== null && (
        <ErrorState
          message="Ce backtest de paires est introuvable parmi les vôtres."
          onRetry={result.retry}
        />
      )}
      {jobId === null && resultId === null && (
        <Card>
          <EmptyState
            icon={<ArrowLeftRight size={28} aria-hidden="true" />}
            title="Aucun backtest de paires affiché"
            description="Choisissez deux instruments proches et des seuils, puis lancez le backtest : la paire, sa référence et l'écart réduit s'afficheront ici."
          />
        </Card>
      )}
    </div>
  );
}
