import { canOpen } from "@/app/navigation";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { NextStepResponse } from "@/shared/lib/api/generated/core-api";

import { shownSteps } from "../../utils/next-step-text";
import { StepsPanel } from "./StepsPanel";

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
  return <StepsPanel id="zone-next" title="Votre prochaine étape" lines={lines} />;
}
