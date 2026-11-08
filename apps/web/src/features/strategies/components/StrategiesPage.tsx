import { useQueryClient } from "@tanstack/react-query";
import { LineChart as CurvesIcon } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { getListBacktestsQueryKey } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useBacktest } from "../hooks/useBacktest";
import { useFollowedJob } from "../hooks/useFollowedJob";
import {
  PATHS_STUDY_PARAM,
  TUNING_STUDY_PARAM,
  UNCERTAINTY_STUDY_PARAM,
} from "../hooks/useRobustnessStudy";
import { useStartBacktest } from "../hooks/useStartBacktest";
import { useStrategyTemplates } from "../hooks/useStrategyTemplates";
import { BacktestMeasures, BacktestResultView } from "./BacktestResultView";
import { BacktestSetupForm } from "./BacktestSetupForm";
import { LiveStrategiesCard } from "./LiveStrategiesCard";
import { RobustnessCard } from "./RobustnessCard";
import { StrategyStudyResults } from "./StrategyStudyResults";

const PORTFOLIO_PERMISSION = "portfolio:manage";
/** Instrument proposé à l'ouverture : Coca-Cola, la référence de la page d'accueil. */
const DEFAULT_SYMBOL = "KO";

/**
 * Stratégies et backtesting (ANA-03, ANA-04, ANA-05) : choisir un instrument, une période et des
 * stratégies, lancer le calcul (job suivi en direct, NFR-01), puis comparer les courbes et les
 * mesures, puis éprouver le résultat (EXT-14, EXT-15). L'adresse garde le job suivi (`?job=`)
 * puis le résultat (`?backtest=`) : un rechargement reprend où l'on en était, et « Mes analyses »
 * rouvre un résultat.
 */
export function StrategiesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useCurrentUser();
  const canTrade = hasPermission(PORTFOLIO_PERMISSION);
  const [params, setParams] = useSearchParams();
  const jobId = params.get("job");
  const backtestId = params.get("backtest");
  const pathsStudyId = params.get(PATHS_STUDY_PARAM);
  const tuningStudyId = params.get(TUNING_STUDY_PARAM);
  const uncertaintyStudyId = params.get(UNCERTAINTY_STUDY_PARAM);
  const isStudyOpen =
    pathsStudyId !== null || tuningStudyId !== null || uncertaintyStudyId !== null;
  const templates = useStrategyTemplates();
  const start = useStartBacktest((startedJobId) => {
    setParams({ job: startedJobId });
  });
  const followed = useFollowedJob(jobId);
  const result = useBacktest(backtestId);
  const finishedResultId = followed.job?.status === "SUCCEEDED" ? followed.job.resultId : null;

  // Le calcul fini : l'adresse passe au résultat, qui reste rouvrable, et « Mes analyses » le liste
  useEffect(() => {
    if (finishedResultId !== null) {
      setParams({ backtest: finishedResultId }, { replace: true });
      void queryClient.invalidateQueries({ queryKey: getListBacktestsQueryKey() });
    }
  }, [finishedResultId, setParams, queryClient]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stratégies et backtesting"
        description={
          <>
            Comparez des stratégies sur l'historique d'un actif, frais compris : un{" "}
            <TermLabel label="backtest" code="backtest" /> rejoue chaque séance avec les seuls cours
            connus ce jour-là.
          </>
        }
      />
      {/* Le formulaire sur toute la largeur (deux colonnes sur un grand écran), les résultats dessous */}
      <div className="grid grid-cols-1 gap-6">
        <Card title="Backtest à lancer" headingLevel={2}>
          {templates.templates !== null ? (
            <BacktestSetupForm
              templates={templates.templates}
              initialSymbol={params.get("symbol") ?? DEFAULT_SYMBOL}
              onSubmit={start.start}
              isStarting={start.isStarting}
              problem={start.problem}
            />
          ) : templates.error !== null ? (
            <ErrorState
              message="La bibliothèque de stratégies est indisponible pour le moment."
              onRetry={templates.retry}
            />
          ) : (
            // À la hauteur du formulaire : la carte du dessous ne se fait pas repousser
            <Skeleton className="h-[70rem]" />
          )}
        </Card>
        <div className="flex min-w-0 flex-col gap-6">
          {jobId !== null && followed.job !== null && (
            <Card>
              <JobProgress
                title="Backtest"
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
          {backtestId !== null && result.backtest !== null && (
            <BacktestResultView backtest={result.backtest} />
          )}
          {backtestId !== null && result.isLoading && <Skeleton className="h-96" />}
          {backtestId !== null && result.error !== null && (
            <ErrorState
              message="Ce backtest est introuvable parmi les vôtres."
              onRetry={result.retry}
            />
          )}
          {/* Après le formulaire : son arrivée ne pousse pas cette carte hors de l'écran */}
          {jobId === null &&
            backtestId === null &&
            !isStudyOpen &&
            templates.templates !== null && (
              <Card>
                <EmptyState
                  icon={<CurvesIcon size={28} aria-hidden="true" />}
                  title="Aucun backtest affiché"
                  description="Choisissez un instrument, une période et des stratégies, puis lancez le backtest : les courbes et les mesures s'afficheront ici."
                />
              </Card>
            )}
        </div>
      </div>
      {backtestId !== null && result.backtest !== null && (
        <BacktestMeasures backtest={result.backtest} />
      )}
      {backtestId !== null && result.backtest !== null && templates.templates !== null && (
        <RobustnessCard backtest={result.backtest} templates={templates.templates} />
      )}
      {isStudyOpen && (
        <StrategyStudyResults
          pathsId={pathsStudyId}
          tuningId={tuningStudyId}
          uncertaintyId={uncertaintyStudyId}
        />
      )}
      {canTrade && <LiveStrategiesCard />}
    </div>
  );
}
