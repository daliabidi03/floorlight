import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { canOpen } from "@/app/navigation";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { NextStepResponse } from "@/shared/lib/api/generated/core-api";

import { shownSteps } from "../../utils/next-step-text";
import { ZONE_PANEL } from "./zone-styles";
import { ZoneHeading } from "./ZoneHeading";

/** Trois étapes : la suite se choisit d'un coup d'œil. */
const SHOWN_STEPS = 3;

/**
 * Zone D, Votre prochaine étape (EXT-243, B.5) : trois liens numérotés, choisis selon l'état réel de
 * l'apprenant, chacun avec une ligne de contexte tirée de ses données ; seulement des écrans que son
 * rôle peut ouvrir. Jamais une recommandation d'achat ou de vente.
 */
export function NextStepsZone({ steps }: { steps: NextStepResponse[] }) {
  const { hasPermission } = useCurrentUser();
  const lines = shownSteps(steps, (path) => canOpen(path, hasPermission)).slice(0, SHOWN_STEPS);
  return (
    <section
      aria-labelledby="zone-next"
      className={`${ZONE_PANEL} bg-surface-1 px-5 py-4 lg:col-span-5`}
    >
      <ZoneHeading id="zone-next" title="Votre prochaine étape" />
      <ol className="flex flex-col">
        {lines.map((line, index) => (
          <li key={line.to} className="border-t border-hairline first:border-t-0">
            <Link
              to={line.to}
              className="flex items-center gap-4 rounded-field py-4 text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pill-active font-numeric text-sm font-semibold text-pill-active-text"
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">{line.title}</span>
                <span className="block text-sm text-text-muted">{line.context}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="text-text-muted" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
