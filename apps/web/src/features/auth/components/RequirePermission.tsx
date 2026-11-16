import type { ReactNode } from "react";

import { type Access, canAccess } from "@/app/access";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCurrentUser } from "../hooks/useCurrentUser";

interface RequirePermissionProps {
  /**
   * Ce que l'écran demande (navigation.ts, ADR-086) : une permission, ou l'une de plusieurs ;
   * absent, l'écran est ouvert à tout connecté.
   */
  permission: Access | undefined;
  /** Titre de l'écran, repris sur la page de refus. */
  title: string;
  children: ReactNode;
}

/**
 * Masque un écran à qui n'en a pas la permission (SEC-02). Le serveur refuse de toute façon chaque
 * appel non autorisé (403) : cette garde évite seulement d'afficher un écran inutilisable. Une
 * adresse tapée à la main mène à « Accès non autorisé » (EXT-122) : une phrase simple, sans code
 * technique, et le retour au tableau de bord, qui mène à tout ce que le rôle permet.
 */
export function RequirePermission({ permission, title, children }: RequirePermissionProps) {
  const { account, isLoading, loadingProblem, reload, hasPermission } = useCurrentUser();
  if (permission === undefined) {
    return children;
  }
  if (loadingProblem !== null) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <PageHeader title={title} />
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
  if (!canAccess(permission, hasPermission)) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6" data-access-denied="">
        <PageHeader
          title="Accès non autorisé"
          purpose={`« ${title} » ne fait pas partie de votre rôle.`}
        />
        <EmptyState
          image="chambre-forte-1967"
          title="Cet écran n'est pas ouvert à votre rôle"
          description="Votre tableau de bord mène à tout ce que votre rôle permet. Un administrateur peut changer votre rôle."
          action={<ButtonLink to="/dashboard">Retour à mon tableau de bord</ButtonLink>}
        />
      </div>
    );
  }
  return children;
}
