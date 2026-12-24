import { RefreshCw } from "lucide-react";

import { formatNumber, formatTime } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { usePlatformSupervision } from "../hooks/usePlatformSupervision";
import type { ServiceHealthView } from "../hooks/useServicesHealth";

function summarize(services: ServiceHealthView[]): string {
  if (services.some((service) => service.state === "checking")) {
    return "vérification des services en cours…";
  }
  const upCount = services.filter((service) => service.state === "up").length;
  if (upCount === services.length) {
    return `les ${services.length} services répondent, ainsi que leurs bases de données.`;
  }
  const failing = services
    .filter((service) => service.state !== "up")
    .map((service) => service.name)
    .join(", ");
  return `${upCount} service(s) sur ${services.length} répondent ; à vérifier : ${failing}.`;
}

function Reading({ label, value, isAlert }: { label: string; value: string; isAlert: boolean }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd
        className={classNames(
          "font-numeric text-lg font-medium",
          isAlert ? "text-warning-text" : "text-text",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * L'essentiel de la supervision sur une bande (audit du 23/12/2026) : incidents, fraîcheur du
 * relevé et latence p95, à côté du bouton qui relance la vérification.
 */
export function SupervisionSummary({
  services,
  onCheck,
}: {
  services: ServiceHealthView[];
  onCheck: () => void;
}) {
  const { supervision, retry } = usePlatformSupervision();
  const timezone = usePreferencesStore((state) => state.timezone);
  const metrics = supervision?.metrics;
  const latency = metrics?.apiP95LatencyMilliseconds ?? null;
  const incidents =
    services.filter((service) => service.state === "down" || service.state === "unreachable")
      .length + (supervision?.sources.filter((source) => source.state !== "OK").length ?? 0);
  return (
    <section
      aria-label="Résumé de la supervision"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 px-5 py-3"
    >
      <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
        {/* Trois colonnes fixes au téléphone : une mesure qui arrive ne pousse rien */}
        <dl className="grid w-full grid-cols-3 gap-x-4 sm:flex sm:w-auto sm:gap-x-10">
          <Reading label="Incidents" value={formatNumber(incidents, 0)} isAlert={incidents > 0} />
          <Reading
            label="Dernier relevé"
            value={
              supervision === null ? "—" : formatTime(new Date(supervision.checkedAt), timezone)
            }
            isAlert={false}
          />
          <Reading
            label="Latence p95"
            value={latency === null ? "—" : `${formatNumber(latency, 0)} ms`}
            isAlert={
              latency !== null &&
              metrics !== undefined &&
              latency >= metrics.apiLatencyTargetMilliseconds
            }
          />
        </dl>
        <Button
          className="sm:ml-auto"
          icon={<RefreshCw size={18} aria-hidden="true" />}
          onClick={() => {
            onCheck();
            retry();
          }}
        >
          Vérifier maintenant
        </Button>
      </div>
      <div aria-live="polite" className="text-sm max-sm:min-h-[calc(2lh_+_var(--spacing)_*_3)]">
        <TakeawayLine>{summarize(services)}</TakeawayLine>
      </div>
    </section>
  );
}
