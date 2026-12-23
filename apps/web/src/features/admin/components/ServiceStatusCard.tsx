import { CircleAlert, CircleCheck, CircleX, LoaderCircle } from "lucide-react";

import { formatTime } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { Skeleton } from "@/shared/ui/Skeleton";

import type { DependencyStatus, ServiceHealthView, ServiceState } from "../hooks/useServicesHealth";
import { serviceVersionText } from "../utils/service-version";

const STATES: Record<ServiceState, { label: string; Icon: typeof CircleCheck; className: string }> =
  {
    checking: { label: "Vérification…", Icon: LoaderCircle, className: "text-text-muted" },
    up: { label: "En ligne", Icon: CircleCheck, className: "text-gain-text" },
    down: { label: "Dépendance en panne", Icon: CircleAlert, className: "text-warning-text" },
    unreachable: { label: "Injoignable", Icon: CircleX, className: "text-loss-text" },
  };

const DEPENDENCY_LABELS: Record<string, string> = { database: "Base de données" };

function DependencyLine({ name, status }: { name: string; status: DependencyStatus }) {
  const isUp = status === "UP";
  return (
    <li className="flex items-center justify-between gap-2 text-sm">
      <span className="text-text-muted">{DEPENDENCY_LABELS[name] ?? name}</span>
      <span
        className={classNames(
          "flex items-center gap-1",
          isUp ? "text-gain-text" : "text-loss-text",
        )}
      >
        {isUp ? (
          <CircleCheck size={14} aria-hidden="true" />
        ) : (
          <CircleX size={14} aria-hidden="true" />
        )}
        {isUp ? "répond" : "ne répond pas"}
      </span>
    </li>
  );
}

/** Carte d'état d'un service : état global, version, dépendances, heure de vérification. */
export function ServiceStatusCard({ service }: { service: ServiceHealthView }) {
  const { label, Icon, className } = STATES[service.state];
  const isChecking = service.state === "checking";
  return (
    <article
      aria-busy={isChecking}
      aria-labelledby={`service-${service.name}`}
      className="flex h-full min-w-0 flex-col gap-3 rounded-card surface-glass border p-5 xl:gap-2 xl:p-3"
    >
      {/* Sur un écran étroit, l'état passe sous le nom plutôt que d'élargir la carte (NFR-03). */}
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <h2 id={`service-${service.name}`} className="font-numeric text-base font-medium">
          {service.name}
        </h2>
        <p className={classNames("flex items-center gap-1 text-sm font-medium", className)}>
          <Icon
            size={16}
            aria-hidden="true"
            className={classNames(isChecking && "animate-spin motion-reduce:animate-none")}
          />
          {label}
        </p>
        <p className="basis-full text-sm text-text-muted">{service.role}</p>
      </header>

      {isChecking ? (
        <>
          <Skeleton className="h-[1lh] w-2/3 text-sm" />
          <Skeleton className="mt-auto h-[1lh] w-1/2 text-xs max-md:h-[calc(2lh_+_var(--spacing))]" />
        </>
      ) : (
        <>
          {Object.keys(service.checks).length > 0 && (
            <ul aria-label="Dépendances" className="flex flex-col gap-1">
              {Object.entries(service.checks).map(([name, status]) => (
                <DependencyLine key={name} name={name} status={status} />
              ))}
            </ul>
          )}
          {service.state === "unreachable" && (
            <p className="text-sm text-text">Aucune réponse ; vérifier avec « task ps ».</p>
          )}
          <dl className="mt-auto flex flex-wrap content-start gap-x-6 gap-y-1 text-xs text-text-muted max-md:min-h-[calc(2lh_+_var(--spacing))]">
            {service.version !== null && (
              <div className="flex gap-1">
                <dt>Version</dt>
                <dd className="font-numeric">{serviceVersionText(service.version)}</dd>
              </div>
            )}
            {service.checkedAt !== null && (
              <div className="flex gap-1">
                <dt>Vérifié à</dt>
                <dd className="font-numeric">{formatTime(new Date(service.checkedAt))}</dd>
              </div>
            )}
            {service.correlationId !== null && (
              <div className="flex gap-1">
                <dt>Référence</dt>
                <dd className="font-numeric">{service.correlationId}</dd>
              </div>
            )}
          </dl>
        </>
      )}
    </article>
  );
}
