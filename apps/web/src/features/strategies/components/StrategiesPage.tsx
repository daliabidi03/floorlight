import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { getListBacktestsQueryKey } from "@/shared/lib/api/generated/market-engine";
import { QuietCardsContext } from "@/shared/lib/surface";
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
import { BacktestMeasures } from "./BacktestResultView";
import { BacktestSetupForm } from "./BacktestSetupForm";
import { BacktestWorkspace } from "./BacktestWorkspace";
import { LiveStrategiesCard } from "./LiveStrategiesCard";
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
    <QuietCardsContext value={true}>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Stratégies et backtesting"
          isDataFirst
          description={
            <>
              Comparez des stratégies sur l'historique d'un actif, frais compris : un{" "}
              <TermLabel label="backtest" code="backtest" /> rejoue chaque séance avec les seuls
              cours connus ce jour-là.
            </>
          }
        />
        {/* L'espace de travail (EXT-232) : les réglages à gauche, collants, qui défilent dans leur
            cadre ; le résultat au centre ; le journal des ordres et la robustesse à droite ; la barre
            d'état dessous. Dès 1 280 px, trois colonnes de 24, 48 et 28 % ; de 1 024 à 1 280 px (5 et 7 douzièmes), la
            colonne de droite passe sous le résultat ; plus étroit, tout s'empile, réglages d'abord. */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start xl:grid-cols-[minmax(0,6fr)_minmax(0,12fr)_minmax(0,7fr)]">
          <div className="min-w-0 lg:sticky lg:top-4 lg:col-span-5 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:overscroll-contain xl:col-span-1">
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
                // À la hauteur du formulaire : le résultat à côté ne se fait pas repousser
                <Skeleton className="h-[40rem]" />
              )}
            </Card>
          </div>
          {backtestId !== null && result.backtest !== null ? (
            <BacktestWorkspace
              key={result.backtest.id}
              backtest={result.backtest}
              templates={templates.templates}
              canGoLive={canTrade}
            />
          ) : (
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 xl:col-span-2">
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
              {backtestId !== null && result.isLoading && <Skeleton className="h-96" />}
              {backtestId !== null && result.error !== null && (
                <ErrorState
                  message="Ce backtest est introuvable parmi les vôtres."
                  onRetry={result.retry}
                />
              )}
              {jobId === null &&
                backtestId === null &&
                !isStudyOpen &&
                templates.templates !== null && (
                  <Card>
                    <EmptyState
                      image="joueurs-d-echecs"
                      title="Aucun backtest affiché"
                      description="Choisissez un instrument, une période et des stratégies, puis lancez le backtest : les courbes et les mesures s'afficheront ici."
                    />
                  </Card>
                )}
            </div>
          )}
        </div>
        {backtestId !== null && result.backtest !== null && (
          <BacktestMeasures backtest={result.backtest} />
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
    </QuietCardsContext>
  );
}
