import { formatNumber } from "@/shared/i18n/format";
import { useGetPlatformInfo } from "@/shared/lib/api/generated/core-api";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { usePlatformPulse } from "../hooks/usePlatformPulse";
import { ArchitectureDiagram } from "./ArchitectureDiagram";
import { DemoFrame } from "./DemoFrame";
import { HomeChapter } from "./HomeChapter";
import { LibraryAttributions } from "./LibraryAttributions";
import { PulseMeasures } from "./PulseMeasures";
import { QualityChecks } from "./QualityChecks";

/**
 * Chapitre 07, sous le capot (ADR-015 D5) : le schéma de l'architecture où la cotation circule, le
 * pouls réel de la plateforme mesuré par Prometheus, ce qui vérifie chaque commit, et les licences
 * des bibliothèques de l'interface (venues de « À propos », B2).
 */
export function EngineRoomChapter() {
  const { ref, isNear, isVisible } = useChapterVisibility();
  const { pulse, isLoading, hasError, correlationId, retry } = usePlatformPulse(isNear, isVisible);
  const platform = useGetPlatformInfo({ query: { enabled: isNear, staleTime: Infinity } });
  const info = platform.data?.data ?? null;
  const upCount = pulse?.services.filter((service) => service.isUp).length ?? 0;
  const deliveryMs = pulse?.quoteDeliveryP95Ms ?? null;

  return (
    <HomeChapter
      id="sous-le-capot"
      sectionRef={ref}
      isWide
      lead={
        <>
          <p>
            Cinq services derrière une seule porte. Le moteur de marché publie chaque cotation dans
            Redis ; core-api la reçoit, déclenche les ordres en attente et la pousse au navigateur
            par WebSocket.
          </p>
          <p>
            Prometheus mesure tout, toutes les 15 secondes. Les chiffres ci-contre sont les siens,
            en ce moment.
          </p>
        </>
      }
      takeaway={
        deliveryMs === null
          ? "une salle de marché, c'est d'abord un flux : chaque cotation traverse le moteur, Redis, core-api et le gateway avant d'arriver à l'écran."
          : `une salle de marché, c'est d'abord un flux : en ce moment, 95 % des cotations arrivent au navigateur en moins de ${formatNumber(deliveryMs, 0)} ms.`
      }
    >
      <div className="flex flex-col gap-5">
        <DemoFrame
          label="Architecture et pouls, en direct"
          inWords={
            pulse === null
              ? "les mesures se chargent."
              : `le navigateur parle au seul gateway, qui route vers core-api, market-engine, ai-service et risk-lab ; les cotations montent du moteur à Redis puis à core-api et au navigateur. ${String(upCount)} services en ligne sur ${String(pulse.services.length)}.`
          }
        >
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
        </DemoFrame>
        <div className="rounded-card border border-border p-5">
          <p className="font-semibold">Chaque commit est vérifié avant d'entrer</p>
          <div className="mt-3">
            <QualityChecks />
          </div>
          {info !== null && (
            <p className="mt-4 font-numeric text-xs text-text-muted">
              {info.name} {info.version} · environnement {info.environment}
            </p>
          )}
        </div>
        <LibraryAttributions />
      </div>
    </HomeChapter>
  );
}
