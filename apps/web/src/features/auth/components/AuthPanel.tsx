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
 * Cadre commun des écrans d'authentification : l'en-tête commun (EXT-87), puis le formulaire sur
 * un papier, au filet d'un pixel, dans le registre de la partie publique (EXT-88).
 */
export function AuthPanel({ title, description, reason, children, footer }: AuthPanelProps) {
  return (
    <div className="auth-panel mx-auto flex w-full max-w-md flex-col gap-6 px-6 py-8">
      <PageHeader title={title} description={description} />
      {reason !== undefined && reason !== null && (
        <p className="border-l-2 border-accent-text pl-3 text-sm">{reason}</p>
      )}
      <div className="rounded-card border border-border bg-surface-1 p-6">{children}</div>
      {footer !== undefined && (
        <div className="flex flex-col gap-3 text-sm text-text-muted">{footer}</div>
      )}
    </div>
  );
}
