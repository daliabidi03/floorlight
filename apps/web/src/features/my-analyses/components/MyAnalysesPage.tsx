import { useQueryClient } from "@tanstack/react-query";
import { FolderSearch } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { useActuarialStudies } from "@/features/actuarial/hooks/useStudies";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { countOf } from "@/shared/i18n/format";
import { useUrlTab } from "@/shared/lib/use-url-tab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Notice } from "@/shared/ui/Notice";
import { LabDisclaimer } from "@/shared/ui/LabDisclaimer";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { usePairsBacktests } from "@/features/advanced-strategies/hooks/usePairsBacktests";
import { useAgentRuns } from "@/features/ai-agent/hooks/useAgentRuns";
import { useMyRecommendations } from "@/features/portfolios/hooks/useMyRecommendations";
import { useWeeklyReports } from "@/features/portfolios/hooks/useWeeklyReports";
import { useAssetAnalyses } from "@/features/predictions/hooks/useAssetAnalyses";
import { usePredictionAnalyses } from "@/features/predictions/hooks/usePredictionAnalyses";
import { useStressRuns } from "@/features/stress-testing/hooks/useStressTests";

import { useComparedBacktests } from "../hooks/useComparedBacktests";
import { useGroupedAnalysesReads } from "../hooks/useGroupedAnalysesReads";
import { useMyJobs } from "../hooks/useMyJobs";
import { useSavedBacktests } from "../hooks/useSavedBacktests";
import { useSavedStrategyStudies } from "../hooks/useSavedStrategyStudies";
import { type AnalysisSources, indexAnalyses, isEverySourceSettled } from "../utils/analysis-index";
import { entryKeyOf } from "../utils/analysis-preview";
import { compareParamOf, comparedIdsOf, MAX_COMPARED_BACKTESTS } from "../utils/comparison";
import { AllAnalysesPanel } from "./AllAnalysesPanel";
import { shownAnalyses } from "../utils/analysis-url-filters";
import { AnalysisPreview } from "./AnalysisPreview";
import { DetailedExport } from "./DetailedExport";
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

const COMPARE_PARAM = "compare";
/** L'analyse dont l'aperçu est ouvert à côté de l'historique (EXT-234). */
const PREVIEW_PARAM = "apercu";

/**
 * Mes analyses (UI-09, EXT-30) : d'abord toutes les analyses sur une liste, filtrable par type,
 * statut, période et instrument, avec le statut de chaque calcul ; puis un onglet par type, avec ses
 * mesures propres. Tout se rouvre tel qu'il a été calculé et s'exporte. L'onglet et la sélection
 * comparée sont gardés dans l'adresse (`?onglet=`, `?compare=`) : un rechargement les garde.
 */
export function MyAnalysesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useCurrentUser();
  const canBacktest = hasPermission(BACKTEST_PERMISSION);
  const canUseAi = hasPermission(AI_PERMISSION);
  // Le moteur de marché et l'IA en une lecture chacun (NFR-01, ADR-094) : leurs listes séparées
  // attendent, puis trouvent leurs données déjà là
  const { isReady } = useGroupedAnalysesReads({ canUseAi });
  const canStressTest = hasPermission(STRESS_TEST_PERMISSION);
  const stressRuns = useStressRuns(canStressTest);
  const canUseActuarial = hasPermission(ACTUARIAL_PERMISSION);
  const actuarial = useActuarialStudies(canUseActuarial);
  const predictions = usePredictionAnalyses(canUseAi && isReady);
  const agentRuns = useAgentRuns(canUseAi && isReady);
  const recommendations = useMyRecommendations(canUseAi && isReady);
  const [openedPredictionId, setOpenedPredictionId] = useState<string | null>(null);
  const assetAnalyses = useAssetAnalyses(canUseAi && isReady);
  const [openedAssetAnalysisId, setOpenedAssetAnalysisId] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  // La sélection est un état de l'écran : une case se coche dès le clic. L'adresse la suit, après
  // coup (le routeur navigue en transition) ; elle ne sert qu'à l'ouverture de la page.
  const [selectedIds, setSelectedIds] = useState(() => comparedIdsOf(params.get(COMPARE_PARAM)));
  const canManagePortfolios = hasPermission(PORTFOLIO_PERMISSION);
  const weeklyReports = useWeeklyReports(canManagePortfolios);
  const saved = useSavedBacktests(canBacktest && isReady);
  const studies = useSavedStrategyStudies(canBacktest && isReady);
  const pairs = usePairsBacktests(canBacktest && isReady);
  const savedIds = new Set(saved.backtests?.map((backtest) => backtest.id) ?? []);
  // Un identifiant inconnu (supprimé, ou celui d'un autre) est ignoré, jamais demandé
  const comparedIds = selectedIds.filter((id) => savedIds.has(id));
  const compared = useComparedBacktests(comparedIds.length >= MIN_COMPARED ? comparedIds : []);
  const compareParam = compareParamOf(selectedIds);
  const myJobs = useMyJobs({
    canUseAi,
    canUseRiskLab: canStressTest || canUseActuarial,
    areGroupedReadsDone: isReady,
  });
  const sources: AnalysisSources = {
    backtests: saved.backtests,
    strategyStudies: studies.studies,
    pairs: pairs.backtests,
    predictions: predictions.analyses,
    assetAnalyses: assetAnalyses.analyses,
    weeklyReports: weeklyReports.reports,
    recommendations: recommendations.recommendations,
    agentRuns: agentRuns.runs,
    stressRuns: stressRuns.runs,
    actuarialStudies: actuarial.studies,
    jobs: myJobs.jobs,
  };
  const entries = indexAnalyses(sources);
  // L'analyse dont l'aperçu est ouvert (`?apercu=`) ; sinon la première de la liste affichée,
  // filtres compris : le détail ne montre jamais une analyse que la liste cache (EXT-243, partie C)
  const previewParam = params.get(PREVIEW_PARAM);
  const shown = shownAnalyses(entries, params);
  const previewed = shown.find((entry) => entryKeyOf(entry) === previewParam) ?? shown[0] ?? null;

  function previewEntry(key: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set(PREVIEW_PARAM, key);
        return next;
      },
      { replace: true },
    );
  }
  const hasUnavailableSource =
    myJobs.hasError ||
    [
      saved.error,
      studies.error,
      pairs.error,
      predictions.error,
      assetAnalyses.error,
      weeklyReports.error,
    ].some((error) => error !== null) ||
    [recommendations.problem, agentRuns.problem, stressRuns.problem, actuarial.problem].some(
      (problem) => problem !== null,
    );
  const isIndexSettled = isEverySourceSettled([
    { isAllowed: canBacktest, data: saved.backtests, failure: saved.error },
    { isAllowed: canBacktest, data: studies.studies, failure: studies.error },
    { isAllowed: canBacktest, data: pairs.backtests, failure: pairs.error },
    { isAllowed: canUseAi, data: predictions.analyses, failure: predictions.error },
    { isAllowed: canUseAi, data: assetAnalyses.analyses, failure: assetAnalyses.error },
    { isAllowed: canManagePortfolios, data: weeklyReports.reports, failure: weeklyReports.error },
    {
      isAllowed: canUseAi,
      data: recommendations.recommendations,
      failure: recommendations.problem,
    },
    { isAllowed: canUseAi, data: agentRuns.runs, failure: agentRuns.problem },
    { isAllowed: canStressTest, data: stressRuns.runs, failure: stressRuns.problem },
    { isAllowed: canUseActuarial, data: actuarial.studies, failure: actuarial.problem },
  ]);
  const tabs = [
    "toutes",
    ...(canBacktest ? ["backtests", "robustesse", "paires"] : []),
    ...(canUseAi ? ["predictions", "signaux"] : []),
    ...(canManagePortfolios ? ["rapports"] : []),
    ...(canUseAi ? ["recommandations", "agent"] : []),
    ...(canStressTest ? ["stress-tests"] : []),
    ...(canUseActuarial ? ["actuariat"] : []),
  ];
  const [tab, selectTab] = useUrlTab(tabs);

  // Un onglet par type d'analyse déjà faite (EXT-250) : jusqu'à onze onglets, vides pour la
  // plupart, cachaient la liste. Un type illisible garde le sien, qui dit ce qui manque, comme
  // l'onglet demandé dans l'adresse.
  const listOfTab: Record<string, { data: unknown[] | null; failure: unknown }> = {
    backtests: { data: saved.backtests, failure: saved.error },
    robustesse: { data: studies.studies, failure: studies.error },
    paires: { data: pairs.backtests, failure: pairs.error },
    predictions: { data: predictions.analyses, failure: predictions.error },
    signaux: { data: assetAnalyses.analyses, failure: assetAnalyses.error },
    rapports: { data: weeklyReports.reports, failure: weeklyReports.error },
    recommandations: {
      data: recommendations.recommendations,
      failure: recommendations.problem,
    },
    agent: { data: agentRuns.runs, failure: agentRuns.problem },
    "stress-tests": { data: stressRuns.runs, failure: stressRuns.problem },
    actuariat: { data: actuarial.studies, failure: actuarial.problem },
  };
  const hasTab = (value: string) => {
    const list = listOfTab[value];
    return (
      value === tab ||
      // Onglet sans liste propre (« Toutes »), ou liste illisible : il reste
      list?.failure !== null ||
      (list.data?.length ?? 0) > 0
    );
  };

  useEffect(() => {
    if ((params.get(COMPARE_PARAM) ?? "") !== compareParam) {
      // Les autres paramètres (onglet, filtres) restent : seule la comparaison change
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (compareParam === "") {
            next.delete(COMPARE_PARAM);
          } else {
            next.set(COMPARE_PARAM, compareParam);
          }
          return next;
        },
        { replace: true },
      );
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

  const backtestsCard = (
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
  );
  const comparisonCard = saved.backtests !== null && saved.backtests.length > 0 && (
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
  );
  const items = [
    {
      value: "toutes",
      label: "Toutes",
      content: (
        <div className="flex flex-col gap-4">
          {hasUnavailableSource && (
            <Notice tone="warning" title="Une partie de vos analyses est indisponible">
              <span className="flex flex-col items-start gap-2">
                Liste partielle : chaque onglet dit ce qui manque.
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void queryClient.refetchQueries({ type: "active" });
                  }}
                >
                  Réessayer
                </Button>
              </span>
            </Notice>
          )}
          {/* L’historique donne la largeur aux filtres. Le détail reste collant sur grand écran. */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:items-start">
            <div className="min-w-0" data-primary>
              <Card isPanel title="Historique des analyses" headingLevel={2}>
                <AllAnalysesPanel
                  entries={entries}
                  isComplete={isIndexSettled}
                  onOpenPrediction={setOpenedPredictionId}
                  onOpenAssetAnalysis={setOpenedAssetAnalysisId}
                  previewedKey={previewed === null ? null : entryKeyOf(previewed)}
                  onPreview={previewEntry}
                />
              </Card>
            </div>
            {/* Le détail à sa hauteur naturelle, collant : étiré, il laissait un vide en lui */}
            <div className="min-w-0 xl:sticky xl:top-4">
              <AnalysisPreview
                entry={previewed}
                sources={sources}
                onOpenPrediction={setOpenedPredictionId}
                onOpenAssetAnalysis={setOpenedAssetAnalysisId}
              />
            </div>
          </div>
          {/* L'export détaillé et son dictionnaire sous les deux colonnes (EXT-236) : la liste
              reste courte ; il porte sur les analyses affichées, filtres compris */}
          <FoldedPanel title="Exports détaillés" mountsOnOpen>
            <DetailedExport entries={shown} />
          </FoldedPanel>
        </div>
      ),
    },
    ...(canBacktest
      ? [
          {
            value: "backtests",
            label: "Backtests",
            content: (
              <div className="flex flex-col gap-6">
                {backtestsCard}
                {comparisonCard}
              </div>
            ),
          },
          {
            value: "robustesse",
            label: "Robustesse",
            content: (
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
            ),
          },
          {
            value: "paires",
            label: "Paires",
            content: (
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
            ),
          },
        ]
      : []),
    ...(canUseAi
      ? [
          {
            value: "predictions",
            label: "Prédictions",
            content: (
              <Card
                title="Mes prédictions"
                description="Les tendances prévues que vous avez gardées, avec leur explication, telles qu'elles étaient affichées."
              >
                {predictions.analyses !== null ? (
                  <SavedPredictionsTable
                    analyses={predictions.analyses}
                    onOpen={setOpenedPredictionId}
                  />
                ) : predictions.error !== null ? (
                  <ErrorState
                    message="Vos prédictions sont indisponibles pour le moment."
                    onRetry={predictions.retry}
                  />
                ) : (
                  <Skeleton className="h-32" />
                )}
              </Card>
            ),
          },
          {
            value: "signaux",
            label: "Signaux et notes",
            content: (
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
            ),
          },
        ]
      : []),
    ...(canManagePortfolios
      ? [
          {
            value: "rapports",
            label: "Rapports",
            content: (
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
            ),
          },
        ]
      : []),
    ...(canUseAi
      ? [
          {
            value: "recommandations",
            label: "Recommandations",
            content: (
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
            ),
          },
          {
            value: "agent",
            label: "Agent",
            content: (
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
            ),
          },
        ]
      : []),
    ...(canStressTest
      ? [
          {
            value: "stress-tests",
            label: "Stress tests",
            content: (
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
            ),
          },
        ]
      : []),
    ...(canUseActuarial
      ? [
          {
            value: "actuariat",
            label: "Actuariat",
            content: (
              <Card title="Études actuarielles">
                {actuarial.isLoading && <Skeleton className="h-24 w-full" />}
                {actuarial.studies !== null && (
                  <SavedActuarialStudiesTable studies={actuarial.studies} />
                )}
                {actuarial.problem !== null && (
                  <ErrorState
                    message={actuarial.problem.detail}
                    correlationId={actuarial.problem.correlationId}
                    onRetry={actuarial.retry}
                  />
                )}
              </Card>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-8">
      <WorkspaceHeader
        trail={[{ label: "Analyse et IA" }, { label: "Mes analyses" }]}
        icon={<FolderSearch size={22} />}
        isCompact
        title="Mes analyses"
        description={
          <>
            Rouvrez, comparez, exportez en CSV ou en PDF.
            <LabDisclaimer />
          </>
        }
        badges={
          isIndexSettled && entries.length > 0 ? (
            <span className="rounded-full border border-border px-2.5 py-0.5 font-numeric text-xs text-text-muted">
              {countOf(entries.length, "analyse", "analyses")}
            </span>
          ) : undefined
        }
      />
      {!canBacktest && (
        <Notice tone="info" title="Pas de backtest pour votre rôle">
          Les backtests sont réservés aux rôles qui testent des stratégies : trader, analyste et
          administrateur.
        </Notice>
      )}
      <Tabs
        label="Mes analyses par type"
        items={items.filter((item) => hasTab(item.value))}
        value={tab}
        onValueChange={selectTab}
      />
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
    </div>
  );
}
