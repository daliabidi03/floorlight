import { useSearchParams } from "react-router";

import { ModelComparisonPanel } from "@/features/stress-testing/components/ModelComparisonPanel";
import { Card } from "@/shared/ui/Card";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { useModelsGuide } from "../hooks/useModelsGuide";

import { AgentRunsCard } from "./AgentRunsCard";
import { AssetScoreModelsCard } from "./AssetScoreModelsCard";
import { ModelsGuideCard } from "./ModelsGuideCard";
import { SentimentAnalysisCard } from "./SentimentAnalysisCard";
import { TrendModelVersionsSection } from "./TrendModelVersionsSection";
import { TrendTrainingCard } from "./TrendTrainingCard";

/** Les onglets de la page (EXT-243, A.2 n° 9), dans l'adresse (`?onglet=`). */
const TAB_PARAMETER = "onglet";
/** L'instrument filtré dans les versions (`?instrument=KO`). */
const SYMBOL_PARAMETER = "instrument";
const TRAIN_TAB = "entrainer";
const VERSIONS_TAB = "versions";
const SCORES_TAB = "scores";
const SENTIMENT_TAB = "sentiment";
const AGENT_TAB = "agent";
const STRESS_TAB = "stress-testing";
const TABS: string[] = [TRAIN_TAB, VERSIONS_TAB, SCORES_TAB, SENTIMENT_TAB, AGENT_TAB, STRESS_TAB];

/** Entraîner : la nouvelle version, puis le guide de la page (EXT-80). */
function TrainTab() {
  const modelsGuide = useModelsGuide();
  return (
    <div className="flex flex-col gap-6">
      <TrendTrainingCard />
      {modelsGuide.guide === null && modelsGuide.problem === null ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <ModelsGuideCard
          guide={modelsGuide.guide}
          problem={modelsGuide.problem}
          retry={modelsGuide.retry}
        />
      )}
      <Card title="Recalculés à chaque lecture">
        <p className="text-text">
          Régimes de marché, séances inhabituelles, recommandations : aucune version à activer. Ils
          se recalculent sur les dernières données. Méthode et sources sont à côté de chaque
          résultat.
        </p>
      </Card>
    </div>
  );
}

function StressTestingTab() {
  return (
    <section aria-labelledby="modeles-stress" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="modeles-stress" className="text-lg">
          Modèles du stress testing
        </h2>
        <p className="text-sm text-text-muted">
          Comparés sur la crise de 2008 ; la régression, vérifiable à la main, reste en service.
        </p>
      </div>
      <ModelComparisonPanel />
    </section>
  );
}

/**
 * Modèles d'IA (ADM-07, ADR-028 D2) : entraîner une version, comparer ses modèles à la référence,
 * choisir celle qui prédit. Les entraînements et leurs artefacts sont gardés dans MLflow. Une famille
 * de modèles par onglet (EXT-243, A.2 n° 9) : seul l'onglet ouvert lit ses données, et le catalogue
 * des versions n'est plus lu au premier affichage.
 */
export function AiModelsPage() {
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get(TAB_PARAMETER);
  const tab = requestedTab !== null && TABS.includes(requestedTab) ? requestedTab : TRAIN_TAB;
  const changeParameter = (name: string, value: string) => {
    setParams(
      (current) => {
        const search = new URLSearchParams(current);
        if (value === "") {
          search.delete(name);
        } else {
          search.set(name, value);
        }
        return search;
      },
      { replace: true },
    );
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Modèles IA" />
      <Tabs
        label="Familles de modèles"
        value={tab}
        onValueChange={(next) => {
          changeParameter(TAB_PARAMETER, next);
        }}
        items={[
          { value: TRAIN_TAB, label: "Entraîner", content: <TrainTab /> },
          {
            value: VERSIONS_TAB,
            label: "Versions entraînées",
            content: (
              <TrendModelVersionsSection
                symbol={params.get(SYMBOL_PARAMETER) ?? ""}
                onSymbolChange={(symbol) => {
                  changeParameter(SYMBOL_PARAMETER, symbol);
                }}
              />
            ),
          },
          { value: SCORES_TAB, label: "Score des actifs", content: <AssetScoreModelsCard /> },
          { value: SENTIMENT_TAB, label: "Sentiment", content: <SentimentAnalysisCard /> },
          { value: AGENT_TAB, label: "Agent de trading", content: <AgentRunsCard /> },
          { value: STRESS_TAB, label: "Stress testing", content: <StressTestingTab /> },
        ]}
      />
    </div>
  );
}
