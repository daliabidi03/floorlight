import { Plus } from "lucide-react";
import { useState } from "react";

import { usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePolicies } from "../hooks/usePolicies";
import { PolicyCard } from "./PolicyCard";
import { PolicyForm } from "./PolicyForm";

/**
 * Les politiques de diversification (EXT-145, EXT-146) : l'analyste propose, l'administration
 * valide, le trader adopte une politique validée pour un de ses portefeuilles.
 */
export function PoliciesTab({
  canManage,
  canApprove,
  canAdopt,
}: {
  canManage: boolean;
  canApprove: boolean;
  canAdopt: boolean;
}) {
  const { policies, problem, retry } = usePolicies();
  const { portfolios } = usePortfolios(canAdopt);
  const [isFormOpen, setIsFormOpen] = useState(false);
  // Une politique s'adopte pour un portefeuille personnel : un concours garde ses propres règles
  const personal = portfolios?.filter((portfolio) => portfolio.kind === "PERSONAL") ?? null;
  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <div className="flex justify-end">
          <Modal
            isWide
            open={isFormOpen}
            onOpenChange={setIsFormOpen}
            title="Proposer une politique de diversification"
            trigger={
              <Button icon={<Plus size={16} aria-hidden="true" />}>Proposer une politique</Button>
            }
          >
            <PolicyForm
              onDone={() => {
                setIsFormOpen(false);
              }}
            />
          </Modal>
        </div>
      )}
      {problem !== null && <ErrorState message={problem.detail} onRetry={retry} />}
      {policies === null && problem === null && <Skeleton className="h-40 w-full" />}
      {policies !== null && policies.length === 0 && (
        <EmptyState
          title="Aucune politique pour l'instant"
          description={
            canManage
              ? "Proposez des limites de répartition : l'administration les valide, puis les traders peuvent les adopter."
              : "Quand l'administration valide une politique, elle apparaît ici."
          }
        />
      )}
      {policies !== null && policies.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {policies.map((policy) => (
            <PolicyCard
              key={policy.id}
              policy={policy}
              canApprove={canApprove}
              portfolios={canAdopt ? personal : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}
