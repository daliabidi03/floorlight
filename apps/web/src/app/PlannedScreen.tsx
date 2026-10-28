import { CalendarClock } from "lucide-react";

import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";

import type { Screen } from "./navigation";

/**
 * Écran pas encore construit : on affiche honnêtement ce qu'il fera, ses exigences et la phase
 * prévue, plutôt qu'une maquette remplie de fausses données.
 */
export function PlannedScreen({ screen }: { screen: Screen }) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <header>
        <h1 className="text-2xl">{screen.title}</h1>
        <p className="mt-2 text-text-muted">{screen.description}</p>
        <ul aria-label="Exigences couvertes" className="mt-3 flex flex-wrap gap-2">
          {screen.requirements.map((requirement) => (
            <li
              key={requirement}
              className="rounded-field border border-border px-2 py-0.5 font-numeric text-xs text-text-muted"
            >
              {requirement}
            </li>
          ))}
        </ul>
      </header>
      <EmptyState
        icon={<CalendarClock size={32} aria-hidden="true" />}
        title={`Écran prévu en Phase ${screen.phase}`}
        description="Cet écran n'est pas encore ouvert : il arrive dans une prochaine étape du projet. En attendant, suivez les marchés en direct."
        action={
          <ButtonLink to="/markets" variant="secondary">
            Voir les marchés
          </ButtonLink>
        }
      />
    </div>
  );
}
