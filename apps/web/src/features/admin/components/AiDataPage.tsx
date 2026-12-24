import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useAiDatasets } from "../hooks/useAiDatasets";
import { datasetsSummary } from "../utils/ai-datasets";
import { AiDatasetCard } from "./AiDatasetCard";
import { AiDatasetsComparison } from "./AiDatasetsComparison";

/**
 * Données IA (ADM-04, ADR-028 D14) : chaque jeu lu par les modèles, mesuré à l'ouverture. Un jeu
 * n'entre pas depuis cet écran : il arrive par `libs/datasets`, avec sa source et sa licence.
 */
export function AiDataPage() {
  const { datasets, problem, retry } = useAiDatasets();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Données IA"
        actions={
          <ButtonLink to="/admin/ai-models" variant="secondary">
            Voir les modèles
          </ButtonLink>
        }
      />
      {datasets !== null && (
        <>
          <TakeawayLine>{datasetsSummary(datasets)}</TakeawayLine>
          {/* Deux jeux de front sur un grand écran (EXT-243, partie C) : la page tient en moins
          d'écrans, chaque jeu garde ses faits */}
          <div data-primary>
            <AiDatasetsComparison datasets={datasets} />
          </div>
          <FoldedPanel title="Le détail de chaque jeu">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
              {datasets.map((dataset) => (
                <AiDatasetCard key={dataset.code} dataset={dataset} />
              ))}
            </div>
          </FoldedPanel>
        </>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {datasets === null && problem === null && <Skeleton className="h-96 w-full" />}
    </div>
  );
}
