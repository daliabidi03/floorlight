import { RefreshCw } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import {
  HEALTH_REFRESH_INTERVAL_MS,
  type ServiceHealthView,
  useServicesHealth,
} from "../hooks/useServicesHealth";
import { PlatformSupervisionPanel } from "./PlatformSupervisionPanel";
import { ServiceStatusCard } from "./ServiceStatusCard";

const MILLISECONDS_PER_SECOND = 1000;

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

/**
 * Supervision (ADM-12, NFR-05) : chaque service répond-il à travers le gateway, puis ses mesures
 * (disponibilité, erreurs, latence), les sources de données et la base.
 */
export function SupervisionPage() {
  const { services, refreshAll } = useServicesHealth();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Supervision des services"
        description={
          <>
            État de chaque service et de sa base de données, vérifié à travers le gateway toutes les{" "}
            {HEALTH_REFRESH_INTERVAL_MS / MILLISECONDS_PER_SECOND} secondes.
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon={<RefreshCw size={16} aria-hidden="true" />}
              onClick={refreshAll}
            >
              Vérifier maintenant
            </Button>
          </>
        }
      />

      <div aria-live="polite" className="text-sm max-sm:min-h-[calc(2lh_+_var(--spacing)_*_3)]">
        <TakeawayLine>{summarize(services)}</TakeawayLine>
      </div>

      {/* L'objet principal : l'état de chaque service (EXT-243, partie C) */}
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4" data-primary>
        {services.map((service) => (
          <li key={service.name}>
            <ServiceStatusCard service={service} />
          </li>
        ))}
      </ul>

      <PlatformSupervisionPanel />
    </div>
  );
}
