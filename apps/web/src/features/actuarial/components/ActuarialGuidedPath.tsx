import { GuidedPath } from "@/features/stress-testing/components/GuidedPath";
import { useGetActuarialGuidedPath } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * Comment on obtient chaque résultat (EXT-142) : données, modèle, prime, marges, provisions,
 * ruine, une étape à la fois, chacune calculée par le risk-lab sur les vraies données du module,
 * avec sa formule, son chiffre, le pourquoi et sa source. Une erreur ne bloque pas le module.
 */
export function ActuarialGuidedPath() {
  const query = useGetActuarialGuidedPath();
  const steps = query.data?.status === 200 ? query.data.data.steps : null;
  if (query.isError) {
    return null;
  }
  return (
    <Card title="De la donnée à la ruine" headingLevel={2}>
      {steps === null ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <GuidedPath
          steps={steps}
          exampleBank="Portefeuille automobile freMTPL2"
          exampleScenario="100 000 contrats réels"
        />
      )}
    </Card>
  );
}
