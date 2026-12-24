import { Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useModelPortfolios } from "../hooks/useModelPortfolios";
import { ModelComparison } from "./ModelComparison";
import { ModelDetail } from "./ModelDetail";

/**
 * Les portefeuilles modèles (EXT-145) : comparés côte à côte, puis un modèle ouvert. L'analyste en
 * construit et publie ; les autres lisent ceux qui sont publiés et s'en inspirent, sans ordre.
 */
export function ModelPortfoliosTab({
  canManage,
  onBuild,
}: {
  canManage: boolean;
  /** Ouvre l'onglet « Construire un modèle » (EXT-236) : la construction n'est plus une fenêtre. */
  onBuild: () => void;
}) {
  const { models, problem, retry } = useModelPortfolios();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = models?.find((model) => model.id === chosenId) ?? models?.[0] ?? null;
  return (
    <div className="flex flex-col gap-6">
      {/* Un bouton secondaire : l'onglet « Construire un modèle » reste l'action principale */}
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-text">Modèles</h2>
          <Button
            variant="secondary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={onBuild}
          >
            Construire un modèle
          </Button>
        </div>
      )}
      {problem !== null && <ErrorState message={problem.detail} onRetry={retry} />}
      {models === null && problem === null && <Skeleton className="h-48 w-full" />}
      {models !== null && models.length === 0 && (
        <EmptyState
          title="Aucun portefeuille modèle pour l'instant"
          description={
            canManage
              ? "Construisez un modèle : des instruments et leur part. Publié, il est lu par les traders."
              : "Quand un analyste publie un portefeuille modèle, il apparaît ici."
          }
        />
      )}
      {models !== null && models.length > 0 && chosen !== null && (
        <>
          {/* Un seul modèle : rien à comparer, son détail dit déjà ses chiffres (EXT-250) */}
          {models.length > 1 && (
            <ModelComparison models={models} chosenId={chosen.id} onChoose={setChosenId} />
          )}
          <ModelDetail key={chosen.id} model={chosen} />
        </>
      )}
    </div>
  );
}
