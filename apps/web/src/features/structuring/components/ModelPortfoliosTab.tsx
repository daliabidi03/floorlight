import { Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useModelPortfolios } from "../hooks/useModelPortfolios";
import { ModelComparison } from "./ModelComparison";
import { ModelDetail } from "./ModelDetail";
import { ModelPortfolioForm } from "./ModelPortfolioForm";

/**
 * Les portefeuilles modèles (EXT-145) : comparés côte à côte, puis un modèle ouvert. L'analyste en
 * construit et publie ; les autres lisent ceux qui sont publiés et s'en inspirent, sans ordre.
 */
export function ModelPortfoliosTab({ canManage }: { canManage: boolean }) {
  const { models, problem, retry } = useModelPortfolios();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const chosen = models?.find((model) => model.id === chosenId) ?? models?.[0] ?? null;
  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <div className="flex justify-end">
          <Modal
            open={isFormOpen}
            onOpenChange={setIsFormOpen}
            title="Construire un portefeuille modèle"
            trigger={
              <Button icon={<Plus size={16} aria-hidden="true" />}>Construire un modèle</Button>
            }
          >
            <ModelPortfolioForm
              onDone={() => {
                setIsFormOpen(false);
              }}
            />
          </Modal>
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
          <ModelComparison models={models} chosenId={chosen.id} onChoose={setChosenId} />
          <ModelDetail key={chosen.id} model={chosen} />
        </>
      )}
    </div>
  );
}
