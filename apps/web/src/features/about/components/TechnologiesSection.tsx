import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Link } from "react-router";

import { useChapterVisibility } from "@/features/home/hooks/useChapterVisibility";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlatformPulse } from "../hooks/usePlatformPulse";
import { ArchitectureDiagram } from "./ArchitectureDiagram";
import { PulseMeasures } from "./PulseMeasures";
import { QualityChecks } from "./QualityChecks";

/** Les technologies, par couche (ADR-001), en mots que tout le monde reconnaît. */
const STACK: { layer: string; tools: string }[] = [
  { layer: "Interface", tools: "React, TypeScript, Tailwind CSS" },
  { layer: "Cœur", tools: "Java 21, Spring Boot" },
  { layer: "Calcul et IA", tools: "Python, FastAPI, scikit-learn, PyTorch" },
  { layer: "Données", tools: "PostgreSQL, Redis" },
  { layer: "Exploitation", tools: "Docker, Prometheus, Grafana" },
];

/** La sécurité, telle que le code la fait (SEC-*), en faits courts. */
const SECURITY = [
  "Mots de passe hachés (Argon2id), adresse e-mail et secret de double authentification chiffrés.",
  "Droits vérifiés par le serveur à chaque action, jamais seulement par l'écran.",
  "Journal d'audit chaîné : une ligne modifiée se voit.",
];

/**
 * Les technologies de Floorlight (EXT-97) : la pile par couche, l'architecture où circule chaque
 * cotation avec le pouls réel de la plateforme (Prometheus), ce qui vérifie chaque commit, la
 * sécurité, et le design system de l'interface. Venu du chapitre « Sous le capot » du récit de la
 * salle de marché, qui raconte désormais une vraie salle.
 */
export function TechnologiesSection() {
  const { ref, isNear, isVisible } = useChapterVisibility();
  const { pulse, isLoading, hasError, correlationId, retry } = usePlatformPulse(isNear, isVisible);
  return (
    <section ref={ref} aria-labelledby="technologies" className="flex flex-col gap-6">
      <h2 id="technologies" className="font-display text-3xl font-bold">
        Les technologies
      </h2>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {STACK.map(({ layer, tools }) => (
          <div key={layer} className="flex flex-col gap-0.5 border-t border-border pt-3">
            <dt className="text-sm text-text-muted">{layer}</dt>
            <dd>{tools}</dd>
          </div>
        ))}
      </dl>
      <figure className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-5">
        <figcaption className="text-sm text-text-muted">
          Cinq services derrière une seule porte, mesurés en ce moment par Prometheus.
        </figcaption>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr] lg:items-start">
          <ArchitectureDiagram services={pulse?.services ?? []} />
          {isLoading && <Skeleton className="h-48 w-full" />}
          {hasError && (
            <ErrorState
              message="Les mesures de Prometheus n'ont pas pu être lues."
              correlationId={correlationId}
              onRetry={retry}
            />
          )}
          {pulse !== null && <PulseMeasures pulse={pulse} />}
        </div>
      </figure>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold">Chaque fusion vérifiée</h3>
          {/* La vérité sur la chaîne (ADR-032, EXT-241 V-09) : les minutes de l'intégration continue
          sont épuisées, la même vérification tourne en local avant chaque fusion */}
          <p className="text-sm text-text-muted">
            L'intégration continue en ligne est suspendue depuis le 05/11/2026 : avant chaque
            fusion, toute la vérification tourne sur la machine du projet.
          </p>
          <QualityChecks />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold">La sécurité</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {SECURITY.map((fact) => (
              <li key={fact} className="flex items-start gap-3">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-accent-text"
                />
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Link
        to="/design"
        className="inline-flex min-h-10 w-fit items-center gap-1 text-accent-text hover:underline"
      >
        Le design system de l'interface
        <ArrowUpRight aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}
