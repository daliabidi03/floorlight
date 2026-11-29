import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { canOpen } from "@/app/navigation";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { NextStepResponse } from "@/shared/lib/api/generated/core-api";

import { shownSteps } from "../../utils/next-step-text";
import { ZONE_PANEL } from "./zone-styles";
import { ZoneHeading } from "./ZoneHeading";

/**
 * Zone D, Votre prochaine étape (EXT-243, B.5) : cinq liens numérotés, choisis selon l'état réel de
 * l'apprenant, chacun avec une ligne de contexte tirée de ses données ; seulement des écrans que son
 * rôle peut ouvrir. Jamais une recommandation d'achat ou de vente.
 */
export function NextStepsZone({ steps }: { steps: NextStepResponse[] }) {
  const { hasPermission } = useCurrentUser();
  const lines = shownSteps(steps, (path) => canOpen(path, hasPermission));
  return (
    <section
      aria-labelledby="zone-next"
      className={`${ZONE_PANEL} bg-surface-1 px-5 py-4 lg:col-span-3`}
    >
      <ZoneHeading id="zone-next" title="Votre prochaine étape" />
      <ol className="mt-1 flex flex-col">
        {lines.map((line, index) => (
          <li key={line.to} className="border-t border-hairline first:border-t-0">
            <Link
              to={line.to}
              className="flex items-center gap-3 py-2.5 text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span aria-hidden="true" className="w-5 font-numeric text-xs text-gain-text">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{line.title}</span>
                <span className="block truncate text-xs text-text-muted">{line.context}</span>
              </span>
              <ArrowRight size={14} aria-hidden="true" className="text-text-muted" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
