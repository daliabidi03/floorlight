import { CircleCheck, TriangleAlert } from "lucide-react";

import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  ServiceMetricsResponse,
  SupervisionMetricsResponse,
} from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Notice } from "@/shared/ui/Notice";

const SHARE_DIGITS = 2;
const RATE_DIGITS = 2;
const MILLISECOND_DIGITS = 0;

function milliseconds(value: number | null): string {
  return value === null ? "—" : `${formatNumber(value, MILLISECOND_DIGITS)} ms`;
}

function share(value: number | null): string {
  return value === null ? "—" : formatRate(value, SHARE_DIGITS);
}

const COLUMNS: DataTableColumn<ServiceMetricsResponse>[] = [
  { key: "job", header: "Service", render: (row) => row.job, csvValue: (row) => row.job },
  {
    key: "up",
    header: "En ce moment",
    render: (row) => (
      <span className={row.isUp ? "text-gain-text" : "text-loss-text"}>
        {row.isUp ? "en ligne" : "hors ligne"}
      </span>
    ),
    csvValue: (row) => (row.isUp ? "en ligne" : "hors ligne"),
  },
  {
    key: "availability",
    header: "Disponibilité 24 h",
    isNumeric: true,
    render: (row) => share(row.availability24h),
    csvValue: (row) => String(row.availability24h ?? ""),
  },
  {
    key: "rate",
    header: "Requêtes / s",
    isNumeric: true,
    render: (row) =>
      row.requestsPerSecond === null ? "—" : formatNumber(row.requestsPerSecond, RATE_DIGITS),
    csvValue: (row) => String(row.requestsPerSecond ?? ""),
  },
  {
    key: "errors",
    header: "Erreurs 5xx",
    isNumeric: true,
    render: (row) => share(row.errorRatio),
    csvValue: (row) => String(row.errorRatio ?? ""),
  },
  {
    key: "latency",
    header: "Latence p95",
    isNumeric: true,
    render: (row) => milliseconds(row.p95LatencyMilliseconds),
    csvValue: (row) => String(row.p95LatencyMilliseconds ?? ""),
  },
];

/**
 * Ce que Prometheus mesure de chaque service (ADM-12, NFR-05) : disponibilité sur 24 h, débit,
 * erreurs et latence sur 5 minutes, et la latence de l'API face à l'objectif de NFR-01.
 */
export function ServiceMetricsCard({ metrics }: { metrics: SupervisionMetricsResponse }) {
  const latency = metrics.apiP95LatencyMilliseconds;
  const isWithinTarget = latency === null || latency < metrics.apiLatencyTargetMilliseconds;
  return (
    <Card
      title="Disponibilité, erreurs et latence"
      description="Mesures de Prometheus : disponibilité sur 24 h, le reste sur les 5 dernières minutes"
      headingLevel={3}
    >
      {!metrics.isAvailable ? (
        <Notice tone="warning" title="Prometheus ne répond pas">
          Les mesures sont indisponibles ; l'état de chaque service, plus haut, reste vérifié.
        </Notice>
      ) : (
        <div className="flex flex-col gap-3">
          <p
            className={classNames(
              "flex items-center gap-2 text-sm",
              isWithinTarget ? "text-gain-text" : "text-warning-text",
            )}
          >
            {isWithinTarget ? (
              <CircleCheck size={16} aria-hidden="true" />
            ) : (
              <TriangleAlert size={16} aria-hidden="true" />
            )}
            <span>
              API au gateway : 95e centile à {milliseconds(latency)}, objectif sous{" "}
              {formatNumber(metrics.apiLatencyTargetMilliseconds, MILLISECOND_DIGITS)} ms :{" "}
              {latency === null ? "aucune requête mesurée." : isWithinTarget ? "tenu." : "dépassé."}
            </span>
          </p>
          <DataTable
            caption="Mesures de chaque service"
            columns={COLUMNS}
            rows={metrics.services}
            getRowId={(row) => row.job}
            emptyState={
              <EmptyState
                title="Aucun service mesuré"
                description="Prometheus n'a encore relevé aucun service."
              />
            }
          />
        </div>
      )}
    </Card>
  );
}
