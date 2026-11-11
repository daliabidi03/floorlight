import type { ChainStepResponse } from "@/shared/lib/api/generated/risk-lab";
import { StepChain } from "@/shared/ui/StepChain";

/** Le calcul d'un stress test en un schéma (EXT-69) : du scénario aux zones. */
export function GuideChainDiagram({ steps }: { steps: ChainStepResponse[] }) {
  return <StepChain steps={steps} label="Le calcul d'un stress test, étape par étape" />;
}
