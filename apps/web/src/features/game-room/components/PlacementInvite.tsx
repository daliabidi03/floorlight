import { Compass } from "lucide-react";

import { ButtonLink } from "@/shared/ui/ButtonLink";

import { PLACEMENT_PATH } from "../utils/game-room-paths";

/**
 * L'invitation d'un nouveau joueur (EXT-249) : passer le test de niveau avant sa première partie.
 * Facultatif : « Commencer le niveau 1 » reste juste en dessous.
 */
export function PlacementInvite() {
  return (
    <section
      aria-labelledby="test-de-niveau"
      className="flex flex-col gap-4 rounded-card border border-accent/40 bg-surface-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Compass size={24} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-text" />
        <div className="flex flex-col gap-1">
          <h2 id="test-de-niveau" className="text-lg font-semibold text-text">
            Vous connaissez déjà la Bourse ?
          </h2>
          <p className="text-sm text-text-muted">
            Répondez à 16 questions et commencez au niveau qui vous correspond.
          </p>
        </div>
      </div>
      <ButtonLink to={PLACEMENT_PATH} className="self-start whitespace-nowrap sm:self-center">
        Passer le test de niveau
      </ButtonLink>
    </section>
  );
}
