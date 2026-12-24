import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import type { QuickActionSpec } from "../utils/role-dashboards";

const ICON_SIZE = 16;

/**
 * Les actions rapides d'un tableau de bord (EXT-125 à EXT-127) : trois au plus, en boutons
 * secondaires (le bouton principal de l'écran reste celui de la barre du haut). Une action dont
 * l'écran est fermé au rôle n'est pas montrée.
 */
export function QuickActions({ actions }: { actions: QuickActionSpec[] }) {
  const canOpen = useCanOpen();
  const shown = actions.filter((action) => canOpen(action.to)).slice(0, 3);
  if (shown.length === 0) {
    return null;
  }
  return (
    <nav aria-label="Actions rapides" className="flex flex-wrap gap-2">
      {shown.map((action) => (
        <ButtonLink
          key={action.label}
          to={action.to}
          variant="secondary"
          size="sm"
          icon={<action.icon size={ICON_SIZE} aria-hidden="true" />}
        >
          {action.label}
        </ButtonLink>
      ))}
    </nav>
  );
}
