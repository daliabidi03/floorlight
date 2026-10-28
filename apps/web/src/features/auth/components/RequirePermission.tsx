import { ShieldX } from "lucide-react";
import type { ReactNode } from "react";

import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCurrentUser } from "../hooks/useCurrentUser";

interface RequirePermissionProps {
  /** Permission fine exigée (ex. « user:read ») ; sans permission, l'écran est ouvert à tout connecté. */
  permission: string | undefined;
  /** Titre de l'écran, repris sur la page de refus. */
  title: string;
  children: ReactNode;
}

/**
 * Masque un écran à qui n'en a pas la permission (SEC-02). Le serveur refuse de toute façon chaque
 * appel non autorisé (403) : cette garde évite seulement d'afficher un écran inutilisable.
 */
export function RequirePermission({ permission, title, children }: RequirePermissionProps) {
  const { account, isLoading, loadingProblem, reload, hasPermission } = useCurrentUser();
  if (permission === undefined) {
    return children;
  }
  if (loadingProblem !== null) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 className="text-2xl">{title}</h1>
        <ErrorState
          title="Impossible de vérifier vos accès"
          message={loadingProblem.detail}
          correlationId={loadingProblem.correlationId}
          onRetry={reload}
        />
      </div>
    );
  }
  if (isLoading || account === null) {
    return (
      <div aria-busy="true" className="mx-auto flex max-w-4xl flex-col gap-4">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (!hasPermission(permission)) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 className="text-2xl">{title}</h1>
        <EmptyState
          icon={<ShieldX size={32} aria-hidden="true" />}
          title="Accès réservé"
          description={`Cet écran demande la permission « ${permission} », que vos rôles ne donnent pas. Un administrateur peut vous l'attribuer.`}
          action={
            <ButtonLink to="/dashboard" variant="secondary">
              Revenir au tableau de bord
            </ButtonLink>
          }
        />
      </div>
    );
  }
  return children;
}
