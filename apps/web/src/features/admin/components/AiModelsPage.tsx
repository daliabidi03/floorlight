import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import type { TrendModelResponse } from "@/shared/lib/api/generated/ai-service";

import { useModelsGuide } from "../hooks/useModelsGuide";
import { useTrendModels } from "../hooks/useTrendModels";
import { ModelComparisonPanel } from "@/features/stress-testing/components/ModelComparisonPanel";

import { AgentRunsCard } from "./AgentRunsCard";
import { AssetScoreModelsCard } from "./AssetScoreModelsCard";
import { ModelsGuideCard } from "./ModelsGuideCard";
import { SentimentAnalysisCard } from "./SentimentAnalysisCard";
import { TrendModelVersionsTable } from "./TrendModelVersionsTable";
import { TrendTrainingCard } from "./TrendTrainingCard";

/** Les versions par instrument, dans l'ordre reçu (instrument, puis la plus récente d'abord). */
function bySymbol(models: TrendModelResponse[]): [string, TrendModelResponse[]][] {
  const groups = new Map<string, TrendModelResponse[]>();
  for (const model of models) {
    groups.set(model.symbol, [...(groups.get(model.symbol) ?? []), model]);
  }
  return [...groups.entries()];
}

/**
 * Modèles d'IA (ADM-07, ADR-028 D2) : entraîner une version, comparer ses modèles à la référence,
 * choisir celle qui prédit. Les entraînements et leurs artefacts sont gardés dans MLflow.
 */
export function AiModelsPage() {
  const { models, error, retry } = useTrendModels();
  const modelsGuide = useModelsGuide();
  // Le guide en tête, puis le reste, arrivent ensemble : la carte du guide ne pousse plus les
  // cartes suivantes vers le bas (analyse du 14/11/2026). Un guide en panne ne bloque rien.
  if (modelsGuide.guide === null && modelsGuide.problem === null) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <PageHeader title="Modèles d'IA" />
        <Skeleton className="h-[40rem] w-full" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Modèles d'IA" />
      <ModelsGuideCard
        guide={modelsGuide.guide}
        problem={modelsGuide.problem}
        retry={modelsGuide.retry}
      />
      <AssetScoreModelsCard />
      <SentimentAnalysisCard />
      <AgentRunsCard />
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
      <Card title="Recalculés à chaque lecture">
        <p className="text-text">
          Régimes de marché, séances inhabituelles, recommandations : aucune version à activer. Ils
          se recalculent sur les dernières données. Méthode et sources sont à côté de chaque
          résultat.
        </p>
      </Card>
      <TrendTrainingCard />
      {models !== null ? (
        models.length === 0 ? (
          <Card title="Versions entraînées">
            <EmptyState
              title="Aucun modèle entraîné"
              description="Choisissez un instrument ci-dessus et lancez le premier entraînement : sa première version deviendra active."
            />
          </Card>
        ) : (
          bySymbol(models).map(([symbol, versions]) => (
            <Card
              key={symbol}
              title={symbol}
              description={`${String(versions.length)} version${versions.length > 1 ? "s" : ""}`}
            >
              <TrendModelVersionsTable models={versions} />
            </Card>
          ))
        )
      ) : error !== null ? (
        <ErrorState message="Les modèles sont indisponibles pour le moment." onRetry={retry} />
      ) : (
        <Skeleton className="h-64" />
      )}
    </div>
  );
}
