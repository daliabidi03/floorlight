import type { ReactNode } from "react";

import { PageHeader } from "@/shared/ui/PageHeader";

interface AuthPanelProps {
  title: string;
  /** Le complément, derrière ⓘ à côté du titre (EXT-87). */
  description?: string;
  /** Pourquoi la personne arrive ici (une page demandait un compte) : une phrase, visible. */
  reason?: string | null;
  children: ReactNode;
  /** Liens sous le formulaire (« Mot de passe oublié ? », « Créer un compte »…). */
  footer?: ReactNode;
}

/**
 * Cadre commun des écrans d'authentification : un panneau de papier opaque posé devant la vidéo
 * (EXT-94), au filet d'un pixel, dans le registre de la partie publique (EXT-88) ; l'en-tête commun
 * (EXT-87), le formulaire, puis les liens. Il tient dans l'écran sans défilement de la page ; si des
 * messages d'erreur l'allongent sur un très petit écran, seul le panneau défile, rien n'est coupé.
 */
export function AuthPanel({ title, description, reason, children, footer }: AuthPanelProps) {
  return (
    <div className="auth-panel flex max-h-full w-full max-w-[32rem] flex-col gap-4 overflow-y-auto rounded-card border border-border bg-[var(--d-paper)] px-5 py-5 sm:gap-5 sm:px-8 sm:py-6">
      <PageHeader title={title} description={description} />
      {reason !== undefined && reason !== null && (
        <p className="border-l-2 border-accent-text pl-3 text-sm">{reason}</p>
      )}
      <div>{children}</div>
      {footer !== undefined && (
        <div className="flex flex-col gap-2 text-sm text-text-muted">{footer}</div>
      )}
    </div>
  );
}
