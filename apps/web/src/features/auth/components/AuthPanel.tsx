import type { ReactNode } from "react";
import { PagePurpose } from "@/shared/ui/PagePurpose";

interface AuthPanelProps {
  title: string;
  description?: string;
  children: ReactNode;
  /** Liens sous le formulaire (« Mot de passe oublié ? », « Créer un compte »…). */
  footer?: ReactNode;
}

/** Cadre commun des écrans d'authentification : une carte centrée, un titre, un formulaire. */
export function AuthPanel({ title, description, children, footer }: AuthPanelProps) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-12">
      <header>
        <h1 className="text-2xl">{title}</h1>
        <PagePurpose />
        {description !== undefined && <p className="mt-2 text-text-muted">{description}</p>}
      </header>
      <div className="rounded-card surface-glass border p-6">{children}</div>
      {footer !== undefined && (
        <div className="flex flex-col gap-2 text-sm text-text-muted">{footer}</div>
      )}
    </div>
  );
}
