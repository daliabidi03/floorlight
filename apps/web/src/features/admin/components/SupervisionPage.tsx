import { RefreshCw } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import {
  HEALTH_REFRESH_INTERVAL_MS,
  type ServiceHealthView,
  useServicesHealth,
} from "../hooks/useServicesHealth";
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

/** Supervision (ADM-12, première version) : les services répondent-ils à travers le gateway ? */
export function SupervisionPage() {
  const { services, refreshAll } = useServicesHealth();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl">Les services répondent-ils ?</h1>
          <p className="mt-2 text-text-muted">
            État de chaque service et de sa base de données, vérifié à travers le gateway toutes les{" "}
            {HEALTH_REFRESH_INTERVAL_MS / MILLISECONDS_PER_SECOND} secondes.
          </p>
        </div>
        <Button
          variant="secondary"
          icon={<RefreshCw size={16} aria-hidden="true" />}
          onClick={refreshAll}
        >
          Vérifier maintenant
        </Button>
      </header>

      <div aria-live="polite">
        <TakeawayLine>{summarize(services)}</TakeawayLine>
      </div>

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {services.map((service) => (
          <li key={service.name}>
            <ServiceStatusCard service={service} />
          </li>
        ))}
      </ul>

      <p className="text-xs text-text-muted">
        Latences, erreurs et historique : tableau de bord Grafana « Floorlight — Santé de la
        plateforme » (http://localhost:3000). L'écran complet de supervision arrive en Phase 10.
      </p>
    </div>
  );
}
