import { useEffect } from "react";
import { useNavigate } from "react-router";

import { parseJobMessage } from "@/features/strategies/utils/job-message";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";
import { useToastStore } from "@/shared/ui/toast-store";

import { STRESS_TEST_KIND, resultsPath } from "../utils/launch-steps";

/**
 * La fin d'un stress test, où que l'on soit dans l'application (EXT-175) : l'utilisateur peut
 * quitter la page pendant le calcul ; une notification l'avertit et ouvre les résultats.
 */
export function useStressJobNotices(isEnabled: boolean): void {
  const notify = useToastStore((state) => state.notify);
  const navigate = useNavigate();
  useEffect(() => {
    if (!isEnabled) {
      return undefined;
    }
    return subscribeRealtime("/user/queue/jobs", (body) => {
      const message = parseJobMessage(body);
      if (message?.kind !== STRESS_TEST_KIND) {
        return;
      }
      const { resultId } = message;
      if (message.status === "SUCCEEDED" && resultId !== null) {
        notify({
          tone: "success",
          title: "Stress test prêt",
          description: "Les résultats sont dans votre espace de résultats et dans Mes analyses.",
          action: {
            label: "Voir les résultats",
            onSelect: () => {
              void navigate(resultsPath(resultId));
            },
          },
        });
      } else if (message.status === "FAILED") {
        notify({
          tone: "error",
          title: "Stress test interrompu",
          description: message.message === "" ? "Le calcul a échoué." : message.message,
        });
      }
    });
  }, [isEnabled, notify, navigate]);
}
