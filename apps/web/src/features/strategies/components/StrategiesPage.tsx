import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical, History, SlidersHorizontal } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { getListBacktestsQueryKey } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { QuietCardsContext } from "@/shared/lib/surface";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { buttonClassNames } from "@/shared/ui/button-styles";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { LabDisclaimer } from "@/shared/ui/LabDisclaimer";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useBacktest } from "../hooks/useBacktest";
import { useFollowedJob } from "../hooks/useFollowedJob";
import {
  PATHS_STUDY_PARAM,
  TUNING_STUDY_PARAM,
  UNCERTAINTY_STUDY_PARAM,
} from "../hooks/useRobustnessStudy";
import { useStartBacktest } from "../hooks/useStartBacktest";
import { useStrategyTemplates } from "../hooks/useStrategyTemplates";
import { BacktestEmptyWorkspace } from "./BacktestEmptyWorkspace";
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
  const isEmpty = jobId === null && backtestId === null && !isStudyOpen;
  const hasResult = backtestId !== null && result.backtest !== null;
  // Un résultat demandé par l'adresse : la mise en page du résultat est posée dès le premier
  // affichage, avant son arrivée. Sinon, sur téléphone, les réglages partaient en fin de page et un
  // bouton apparaissait dans l'en-tête quand il arrivait (Lighthouse : CLS 0,515, EXT-236-R2)
  const isResultRequested = backtestId !== null;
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
      <div className="flex flex-col gap-8">
        <WorkspaceHeader
          trail={[{ label: "Intelligence Lab" }, { label: "Stratégies" }]}
          icon={<FlaskConical size={22} />}
          isCompact
          title="Stratégies et backtesting"
          badges={<DataBadge kind="simulated-execution" />}
          purpose="Concevez, testez et comparez vos stratégies sur des données historiques."
          description={
            <>
              Comparez des stratégies sur l'historique d'un actif, frais compris : un{" "}
              <TermLabel label="backtest" code="backtest" /> rejoue chaque séance avec les seuls
              cours connus ce jour-là.
            </>
          }
          actions={
            <>
              {/* Sur un écran étroit, les réglages sont sous le résultat : un bouton y mène */}
              {isResultRequested && (
                <a
                  href="#reglages-du-backtest"
                  className={buttonClassNames("secondary", "md", "lg:hidden")}
                >
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  Modifier les réglages
                </a>
              )}
              <ButtonLink
                to="/my-analyses?onglet=backtests"
                variant="secondary"
                icon={<History size={16} aria-hidden="true" />}
              >
                Mes backtests
              </ButtonLink>
            </>
          }
        />
        {/* Le bandeau commun de l'Intelligence Lab (EXT-243, jury) */}
        <LabDisclaimer />
        {/* L'espace de travail (EXT-232, EXT-236 ; composition de l'image 1, EXT-236-R2) : la
            configuration à gauche, collante, qui défile dans son cadre ; les résultats au centre,
            qui dominent (courbe, chiffres, onglets d'analyse) ; le journal de stratégie et la
            robustesse à droite. Dès 1 536 px, 24, 51 et 25 % (ADR-105 D3) ; de 1 024 à 1 536 px
            (5 et 7 douzièmes), la droite passe sous les résultats ; plus étroit, tout s'empile,
            configuration d'abord. */}
        <div
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start 2xl:grid-cols-[minmax(0,24fr)_minmax(0,51fr)_minmax(0,25fr)]"
          data-primary
        >
          {/* Sur un écran étroit, un résultat ouvert passe avant la configuration : l'essentiel
              d'abord (EXT-236) ; sans résultat, la configuration reste en tête */}
          <div
            id="reglages-du-backtest"
            className={classNames(
              "min-w-0 scroll-mt-4 lg:sticky lg:top-4 lg:col-span-5 lg:max-h-[clamp(19rem,calc(100dvh-21rem),44rem)] lg:overflow-y-auto lg:overscroll-contain 2xl:col-span-1",
              isResultRequested && "order-last lg:order-none",
            )}
          >
            <Card isPanel title="Réglages du backtest" headingLevel={2}>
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
          {hasResult && result.backtest !== null ? (
            <BacktestWorkspace
              key={result.backtest.id}
              backtest={result.backtest}
              templates={templates.templates}
              canGoLive={canTrade}
            />
          ) : isEmpty ? (
            templates.templates !== null && <BacktestEmptyWorkspace />
          ) : (
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 2xl:col-span-2">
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
            </div>
          )}
        </div>
        {isStudyOpen && (
          <StrategyStudyResults
            pathsId={pathsStudyId}
            tuningId={tuningStudyId}
            uncertaintyId={uncertaintyStudyId}
          />
        )}
        {/* Les stratégies en direct, en pleine largeur : leur tableau a six colonnes */}
        {canTrade && <LiveStrategiesCard />}
      </div>
    </QuietCardsContext>
  );
}
