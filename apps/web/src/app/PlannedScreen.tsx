import { CalendarClock } from "lucide-react";

import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { PageHeader } from "@/shared/ui/PageHeader";

import type { Screen } from "./navigation";

/**
 * Écran pas encore construit : on affiche honnêtement ce qu'il fera, plutôt qu'une maquette remplie
 * de fausses données. Les exigences et les phases du projet restent dans `navigation.ts`.
 */
export function PlannedScreen({ screen }: { screen: Screen }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={screen.title} description={screen.description} />
      <EmptyState
        icon={<CalendarClock size={32} aria-hidden="true" />}
        title="Écran en préparation"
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
