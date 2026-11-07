import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { useActuarialStudies } from "@/features/actuarial/hooks/useStudies";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePairsBacktests } from "@/features/advanced-strategies/hooks/usePairsBacktests";
import { useAgentRuns } from "@/features/ai-agent/hooks/useAgentRuns";
import { useMyRecommendations } from "@/features/portfolios/hooks/useMyRecommendations";
import { useWeeklyReports } from "@/features/portfolios/hooks/useWeeklyReports";
import { useAssetAnalyses } from "@/features/predictions/hooks/useAssetAnalyses";
import { usePredictionAnalyses } from "@/features/predictions/hooks/usePredictionAnalyses";
import { useStressRuns } from "@/features/stress-testing/hooks/useStressTests";

import { useComparedBacktests } from "../hooks/useComparedBacktests";
import { useSavedBacktests } from "../hooks/useSavedBacktests";
import { useSavedStrategyStudies } from "../hooks/useSavedStrategyStudies";
import { compareParamOf, comparedIdsOf, MAX_COMPARED_BACKTESTS } from "../utils/comparison";
import { BacktestComparison } from "./BacktestComparison";
import { SavedActuarialStudiesTable } from "./SavedActuarialStudiesTable";
import { SavedAgentRunsTable } from "./SavedAgentRunsTable";
import { SavedBacktestsTable } from "./SavedBacktestsTable";
import { SavedPairsBacktestsTable } from "./SavedPairsBacktestsTable";
import { SavedAssetAnalysesTable } from "./SavedAssetAnalysesTable";
import { SavedAssetAnalysisModal } from "./SavedAssetAnalysisModal";
import { SavedPredictionModal } from "./SavedPredictionModal";
import { SavedPredictionsTable } from "./SavedPredictionsTable";
import { SavedRecommendationsTable } from "./SavedRecommendationsTable";
import { SavedStrategyStudiesTable } from "./SavedStrategyStudiesTable";
import { SavedStressTestsTable } from "./SavedStressTestsTable";
import { SavedWeeklyReportsTable } from "./SavedWeeklyReportsTable";

const BACKTEST_PERMISSION = "strategy:run";
const PORTFOLIO_PERMISSION = "portfolio:manage";
const AI_PERMISSION = "ai:use";
const STRESS_TEST_PERMISSION = "stress_test:run";
const ACTUARIAL_PERMISSION = "actuarial:use";
const MIN_COMPARED = 2;

/**
 * Mes analyses (UI-09) : les résultats enregistrés, rouvrables, comparables et exportables (CSV et
 * PDF). La sélection comparée est gardée dans l'adresse (`?compare=`) : un rechargement la garde.
 * Les prédictions gardées, l'agent, les stress tests et les études actuarielles s'y rouvrent tels
 * qu'ils ont été calculés.
 */
export function MyAnalysesPage() {
  const { hasPermission } = useCurrentUser();
  const canBacktest = hasPermission(BACKTEST_PERMISSION);
  const canUseAi = hasPermission(AI_PERMISSION);
  const canStressTest = hasPermission(STRESS_TEST_PERMISSION);
  const stressRuns = useStressRuns(canStressTest);
  const canUseActuarial = hasPermission(ACTUARIAL_PERMISSION);
  const actuarial = useActuarialStudies(canUseActuarial);
  const predictions = usePredictionAnalyses(canUseAi);
  const agentRuns = useAgentRuns(canUseAi);
  const recommendations = useMyRecommendations(canUseAi);
  const [openedPredictionId, setOpenedPredictionId] = useState<string | null>(null);
  const assetAnalyses = useAssetAnalyses(canUseAi);
  const [openedAssetAnalysisId, setOpenedAssetAnalysisId] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  // La sélection est un état de l'écran : une case se coche dès le clic. L'adresse la suit, après
  // coup (le routeur navigue en transition) ; elle ne sert qu'à l'ouverture de la page.
  const [selectedIds, setSelectedIds] = useState(() => comparedIdsOf(params.get("compare")));
  const canManagePortfolios = hasPermission(PORTFOLIO_PERMISSION);
  const weeklyReports = useWeeklyReports(canManagePortfolios);
  const saved = useSavedBacktests(canBacktest);
  const studies = useSavedStrategyStudies(canBacktest);
  const pairs = usePairsBacktests(canBacktest);
  const savedIds = new Set(saved.backtests?.map((backtest) => backtest.id) ?? []);
  // Un identifiant inconnu (supprimé, ou celui d'un autre) est ignoré, jamais demandé
  const comparedIds = selectedIds.filter((id) => savedIds.has(id));
  const compared = useComparedBacktests(comparedIds.length >= MIN_COMPARED ? comparedIds : []);
  const compareParam = compareParamOf(selectedIds);

  useEffect(() => {
    if ((params.get("compare") ?? "") !== compareParam) {
      setParams(compareParam === "" ? {} : { compare: compareParam }, { replace: true });
    }
  }, [compareParam, params, setParams]);

  function toggleCompared(backtestId: string) {
    setSelectedIds((current) => {
      const known = current.filter((id) => savedIds.has(id));
      return known.includes(backtestId)
        ? known.filter((id) => id !== backtestId)
        : [...known, backtestId];
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Mes analyses"
        description="Vos calculs enregistrés : rouvrez-les, comparez-les, exportez-les en CSV ou en PDF."
      />
      {canBacktest ? (
        <>
          <Card
            title="Mes backtests"
            description={`Cochez de 2 à ${MAX_COMPARED_BACKTESTS} backtests pour les comparer ; chacun reçoit une lettre, de A à D.`}
          >
            {saved.backtests !== null ? (
              <SavedBacktestsTable
                backtests={saved.backtests}
                comparedIds={comparedIds}
                onToggleCompared={toggleCompared}
              />
            ) : saved.error !== null ? (
              <ErrorState
                message="Vos backtests sont indisponibles pour le moment."
                onRetry={saved.retry}
              />
            ) : (
              <Skeleton className="h-48" />
            )}
          </Card>
          {saved.backtests !== null && saved.backtests.length > 0 && (
            <Card title="Comparer mes backtests">
              {comparedIds.length < MIN_COMPARED ? (
                <EmptyState
                  title={
                    saved.backtests.length < MIN_COMPARED
                      ? "Un seul backtest enregistré"
                      : "Cochez au moins deux backtests"
                  }
                  description={
                    saved.backtests.length < MIN_COMPARED
                      ? "Lancez un deuxième backtest dans l'écran Stratégies pour comparer deux résultats."
                      : "Les courbes choisies se superposent ici, en base 100, avec leurs mesures côte à côte."
                  }
                />
              ) : compared.backtests !== null ? (
                <BacktestComparison key={comparedIds.join()} backtests={compared.backtests} />
              ) : compared.hasError ? (
                <ErrorState
                  message="Les backtests à comparer sont indisponibles pour le moment."
                  onRetry={compared.retry}
                />
              ) : (
                <Skeleton className="h-96" />
              )}
            </Card>
          )}
          <Card
            title="Mes tests de robustesse"
            description="Surapprentissage et éventail des chemins, tels qu'ils ont été calculés."
          >
            {studies.studies !== null ? (
              <SavedStrategyStudiesTable studies={studies.studies} />
            ) : studies.error !== null ? (
              <ErrorState
                message="Vos tests de robustesse sont indisponibles pour le moment."
                onRetry={studies.retry}
              />
            ) : (
              <Skeleton className="h-48" />
            )}
          </Card>
          <Card
            title="Mes backtests de paires"
            description="Testés dans les stratégies avancées de l'Académie ; chacun s'y rouvre."
          >
            {pairs.backtests !== null ? (
              <SavedPairsBacktestsTable backtests={pairs.backtests} />
            ) : pairs.error !== null ? (
              <ErrorState
                message="Vos backtests de paires sont indisponibles pour le moment."
                onRetry={pairs.retry}
              />
            ) : (
              <Skeleton className="h-32" />
            )}
          </Card>
        </>
      ) : (
        <Notice tone="info" title="Pas de backtest pour votre rôle">
          Les backtests sont réservés aux rôles qui testent des stratégies : trader, analyste et
          administrateur.
        </Notice>
      )}
      {canUseAi && (
        <Card
          title="Mes prédictions"
          description="Les tendances prévues que vous avez gardées, avec leur explication, telles qu'elles étaient affichées."
        >
          {predictions.analyses !== null ? (
            <SavedPredictionsTable analyses={predictions.analyses} onOpen={setOpenedPredictionId} />
          ) : predictions.error !== null ? (
            <ErrorState
              message="Vos prédictions sont indisponibles pour le moment."
              onRetry={predictions.retry}
            />
          ) : (
            <Skeleton className="h-32" />
          )}
        </Card>
      )}
      {canUseAi && (
        <Card
          title="Mes signaux et notes"
          description="Le régime, les séances inhabituelles et les notes d'un instrument, figés le jour où vous les avez gardés."
        >
          {assetAnalyses.analyses !== null ? (
            <SavedAssetAnalysesTable
              analyses={assetAnalyses.analyses}
              onOpen={setOpenedAssetAnalysisId}
            />
          ) : assetAnalyses.error !== null ? (
            <ErrorState
              message="Vos analyses sont indisponibles pour le moment."
              onRetry={assetAnalyses.retry}
            />
          ) : (
            <Skeleton className="h-32" />
          )}
        </Card>
      )}
      <SavedAssetAnalysisModal
        analysisId={openedAssetAnalysisId}
        onClose={() => {
          setOpenedAssetAnalysisId(null);
        }}
      />
      <SavedPredictionModal
        analysisId={openedPredictionId}
        onClose={() => {
          setOpenedPredictionId(null);
        }}
      />
      {canManagePortfolios && (
        <Card
          title="Mes rapports hebdomadaires"
          description="Un PDF par portefeuille, produit chaque lundi : valeur, ordres, risque et alertes de la semaine."
        >
          {weeklyReports.reports !== null ? (
            <SavedWeeklyReportsTable reports={weeklyReports.reports} />
          ) : weeklyReports.error !== null ? (
            <ErrorState
              message="Vos rapports sont indisponibles pour le moment."
              onRetry={weeklyReports.retry}
            />
          ) : (
            <Skeleton className="h-48" />
          )}
        </Card>
      )}
      {canUseAi && (
        <Card title="Recommandations de portefeuille">
          {recommendations.isLoading && <Skeleton className="h-24 w-full" />}
          {recommendations.recommendations !== null && (
            <SavedRecommendationsTable recommendations={recommendations.recommendations} />
          )}
          {recommendations.problem !== null && (
            <ErrorState
              message={recommendations.problem.detail}
              correlationId={recommendations.problem.correlationId}
              onRetry={recommendations.retry}
            />
          )}
        </Card>
      )}
      {canUseAi && (
        <Card title="Agent de trading">
          {agentRuns.isLoading && <Skeleton className="h-24 w-full" />}
          {agentRuns.runs !== null && <SavedAgentRunsTable runs={agentRuns.runs} />}
          {agentRuns.problem !== null && (
            <ErrorState
              message={agentRuns.problem.detail}
              correlationId={agentRuns.problem.correlationId}
              onRetry={agentRuns.retry}
            />
          )}
        </Card>
      )}
      {canStressTest && (
        <Card title="Stress tests">
          {stressRuns.isLoading && <Skeleton className="h-24 w-full" />}
          {stressRuns.runs !== null && <SavedStressTestsTable runs={stressRuns.runs} />}
          {stressRuns.problem !== null && (
            <ErrorState
              message={stressRuns.problem.detail}
              correlationId={stressRuns.problem.correlationId}
              onRetry={stressRuns.retry}
            />
          )}
        </Card>
      )}
      {canUseActuarial && (
        <Card title="Études actuarielles">
          {actuarial.isLoading && <Skeleton className="h-24 w-full" />}
          {actuarial.studies !== null && <SavedActuarialStudiesTable studies={actuarial.studies} />}
          {actuarial.problem !== null && (
            <ErrorState
              message={actuarial.problem.detail}
              correlationId={actuarial.problem.correlationId}
              onRetry={actuarial.retry}
            />
          )}
        </Card>
      )}
    </div>
  );
}
