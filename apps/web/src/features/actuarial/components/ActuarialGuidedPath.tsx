import { GuidedPath } from "@/features/stress-testing/components/GuidedPath";
import { useGetActuarialGuidedPath } from "@/shared/lib/api/generated/risk-lab";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";

/**
 * Comment on obtient chaque résultat (EXT-142) : données, modèle, prime, marges, provisions,
 * ruine, une étape à la fois, chacune calculée par le risk-lab sur les vraies données du module,
 * avec sa formule, son chiffre, le pourquoi et sa source. Une erreur ne bloque pas le module.
 *
 * Un volet replié en bas de page (EXT-250) : en tête, sa barre d'étapes répétait les onglets.
 */
export function ActuarialGuidedPath() {
  const query = useGetActuarialGuidedPath();
  const steps = query.data?.status === 200 ? query.data.data.steps : null;
  if (steps === null) {
    return null;
  }
  return (
    <FoldedPanel title="Le calcul, étape par étape" mountsOnOpen>
      <GuidedPath
        steps={steps}
        exampleBank="Portefeuille automobile freMTPL2"
        exampleScenario="100 000 contrats réels"
      />
    </FoldedPanel>
  );
}
