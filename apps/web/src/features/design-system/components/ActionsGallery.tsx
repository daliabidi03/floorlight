import { ArrowRight, Send } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";

/** Boutons : variantes, tailles, avec icône, désactivé ; et lien en forme de bouton. */
export function ActionsGallery() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button icon={<Send size={18} aria-hidden="true" />}>Passer l'ordre</Button>
        <Button variant="secondary">Comparer les modèles</Button>
        <Button variant="ghost">Annuler</Button>
        <Button variant="danger">Annuler l'ordre</Button>
        <Button disabled>Indisponible</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm">Petit bouton</Button>
        <Button size="sm" variant="secondary">
          Filtrer
        </Button>
        <ButtonLink
          to="/design"
          variant="secondary"
          size="sm"
          icon={<ArrowRight size={16} aria-hidden="true" />}
        >
          Lien en forme de bouton
        </ButtonLink>
      </div>
    </div>
  );
}
