import { Wallet } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useToastStore } from "@/shared/ui/toast-store";

/** Les trois états toujours dessinés (docs/02 §6, règle 8) : chargement, vide, erreur. */
export function StatesGallery() {
  const notify = useToastStore((state) => state.notify);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div
        aria-busy="true"
        className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5"
      >
        <p className="text-sm text-text-muted">Chargement</p>
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-24 w-full" />
      </div>
      <EmptyState
        icon={<Wallet size={32} aria-hidden="true" />}
        title="Aucune position ouverte"
        description="Vous n'avez encore rien acheté dans ce portefeuille. Passez un premier ordre pour commencer."
        action={<Button size="sm">Passer un ordre</Button>}
      />
      <ErrorState
        message="Le service de marché ne répond pas. Vos données sont intactes ; réessayez dans un instant."
        correlationId="3f2c9a1e-7b4d-4e0a-9c21-5d8e6f1a2b3c"
        onRetry={() => {
          notify({
            title: "Nouvelle tentative",
            description: "Exemple : la requête est relancée.",
            tone: "info",
          });
        }}
      />
    </div>
  );
}
