import { PageHeader } from "@/shared/ui/PageHeader";

import { HEALTH_REFRESH_INTERVAL_MS, useServicesHealth } from "../hooks/useServicesHealth";
import { PlatformSupervisionPanel } from "./PlatformSupervisionPanel";
import { ServiceStatusCard } from "./ServiceStatusCard";
import { SupervisionSummary } from "./SupervisionSummary";

const MILLISECONDS_PER_SECOND = 1000;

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
      />

      <SupervisionSummary services={services} onCheck={refreshAll} />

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
