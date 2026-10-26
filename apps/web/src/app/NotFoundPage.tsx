import { Compass } from "lucide-react";

import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="sr-only">Page introuvable</h1>
      <EmptyState
        icon={<Compass size={32} aria-hidden="true" />}
        title="Cette page n'existe pas"
        description="L'adresse est peut-être mal écrite, ou la page a été déplacée. Revenez à l'accueil pour continuer."
        action={<ButtonLink to="/">Revenir à l'accueil</ButtonLink>}
      />
    </div>
  );
}
