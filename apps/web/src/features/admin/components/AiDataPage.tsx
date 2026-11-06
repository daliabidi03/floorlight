import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useAiDatasets } from "../hooks/useAiDatasets";
import { datasetsSummary } from "../utils/ai-datasets";
import { AiDatasetCard } from "./AiDatasetCard";

/**
 * Données IA (ADM-04, ADR-028 D14) : chaque jeu lu par les modèles, mesuré à l'ouverture. Un jeu
 * n'entre pas depuis cet écran : il arrive par `libs/datasets`, avec sa source et sa licence.
 */
export function AiDataPage() {
  const { datasets, problem, retry } = useAiDatasets();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Données des modèles d'IA"
        description="Ce que lit chaque modèle : d'où ça vient, sous quelle licence, et dans quel état."
        actions={
          <ButtonLink to="/admin/ai-models" variant="secondary">
            Voir les modèles
          </ButtonLink>
        }
      />
      {datasets !== null && (
        <>
          <TakeawayLine>{datasetsSummary(datasets)}</TakeawayLine>
          <div className="flex flex-col gap-6">
            {datasets.map((dataset) => (
              <AiDatasetCard key={dataset.code} dataset={dataset} />
            ))}
          </div>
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
