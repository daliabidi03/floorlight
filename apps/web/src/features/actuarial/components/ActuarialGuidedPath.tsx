import { useId, useState } from "react";

import { GuidedPath } from "@/features/stress-testing/components/GuidedPath";
import { useGetActuarialGuidedPath } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * Comment on obtient chaque résultat (EXT-142) : données, modèle, prime, marges, provisions,
 * ruine, une étape à la fois, chacune calculée par le risk-lab sur les vraies données du module,
 * avec sa formule, son chiffre, le pourquoi et sa source. Une erreur ne bloque pas le module.
 *
 * Une barre d'étapes de 48 px au plus, repliée par défaut (EXT-243, A.2 n° 3) : le tableau des
 * produits et le résultat de l'étape en cours passent dans le premier écran ; le parcours complet
 * se déplie sous la barre.
 */
export function ActuarialGuidedPath() {
  const query = useGetActuarialGuidedPath();
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const steps = query.data?.status === 200 ? query.data.data.steps : null;
  if (query.isError) {
    return null;
  }
  return (
    <section aria-labelledby={`${panelId}-titre`} className="flex flex-col gap-3">
      <div className="flex min-h-10 max-h-12 items-center gap-3 rounded-field border border-border bg-surface-1 px-3">
        <h2 id={`${panelId}-titre`} className="section-label min-w-0 sm:shrink-0">
          Le calcul, étape par étape
        </h2>
        {steps === null ? (
          <Skeleton className="h-5 flex-1" />
        ) : (
          <ol
            aria-label="Étapes du calcul"
            className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto"
          >
            {steps.map((step, position) => (
              <li
                key={step.title}
                className="flex shrink-0 items-center gap-1.5 text-xs text-text-muted"
              >
                <span aria-hidden="true" className="font-numeric text-gain-text">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <span className="whitespace-nowrap">{step.title}</span>
              </li>
            ))}
          </ol>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => {
            setIsOpen((current) => !current);
          }}
          className="shrink-0"
        >
          {isOpen ? "Replier" : "Voir le parcours"}
        </Button>
      </div>
      {isOpen && steps !== null && (
        <div
          id={panelId}
          className="rounded-card border border-border bg-surface-1 p-(--card-padding)"
        >
          <GuidedPath
            steps={steps}
            exampleBank="Portefeuille automobile freMTPL2"
            exampleScenario="100 000 contrats réels"
          />
        </div>
      )}
    </section>
  );
}
