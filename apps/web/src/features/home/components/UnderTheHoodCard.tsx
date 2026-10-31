import { Link } from "react-router";

import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { usePlatformPulse } from "../hooks/usePlatformPulse";
import { PulseMeasures } from "./PulseMeasures";

/**
 * « Sous le capot » (ADR-015 D5) : les mesures réelles de la plateforme, lues dans Prometheus,
 * seulement pendant que la carte est à l'écran.
 */
export function UnderTheHoodCard() {
  const { ref, isNear, isVisible } = useChapterVisibility();
  const { pulse, isLoading, hasError, correlationId, retry } = usePlatformPulse(isNear, isVisible);
  return (
    <article
      ref={ref}
      aria-labelledby="under-the-hood-title"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-5"
    >
      <div>
        <h3 id="under-the-hood-title" className="text-lg">
          Sous le capot
        </h3>
        <p className="mt-1 text-sm text-text-muted">
          Une vraie plateforme : cinq services, des cotations en continu, des mesures relevées par
          Prometheus.
        </p>
      </div>
      {(isLoading || (pulse === null && !hasError)) && <Skeleton className="h-40 w-full" />}
      {hasError && (
        <ErrorState
          message="Les mesures n'ont pas pu être lues."
          correlationId={correlationId}
          onRetry={retry}
        />
      )}
      {pulse !== null && <PulseMeasures pulse={pulse} />}
      <Link
        to="/discover#sous-le-capot"
        className="mt-auto text-sm text-accent-text underline-offset-2 hover:underline"
      >
        L'architecture, sur la page Découvrir
      </Link>
    </article>
  );
}
