import { TriangleAlert } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";
import type {
  SlowQueryResponse,
  SupervisionDatabaseResponse,
} from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { queryHeadline } from "../utils/query-headline";

const MILLISECOND_DIGITS = 1;
const COUNT_DIGITS = 0;

function milliseconds(value: number): string {
  return `${formatNumber(value, MILLISECOND_DIGITS)} ms`;
}

const COLUMNS: DataTableColumn<SlowQueryResponse>[] = [
  {
    key: "query",
    header: "Requête",
    // Le SQL replié : la ligne dit sur quoi porte la requête, le texte s'ouvre à la demande (EXT-242)
    render: (row) => (
      <details className="group max-w-md">
        <summary className="flex min-h-6 cursor-pointer flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-medium text-text">{queryHeadline(row.query)}</span>
          <span className="text-text-muted underline-offset-2 group-hover:underline">
            Voir la requête
          </span>
        </summary>
        <code className="mt-2 block font-numeric text-xs [overflow-wrap:anywhere]">
          {row.query}
        </code>
      </details>
    ),
    csvValue: (row) => row.query,
  },
  { key: "role", header: "Service", render: (row) => row.role, csvValue: (row) => row.role },
  {
    key: "calls",
    header: "Appels",
    isNumeric: true,
    render: (row) => formatNumber(row.calls, COUNT_DIGITS),
    csvValue: (row) => String(row.calls),
  },
  {
    key: "mean",
    header: "Moyenne",
    isNumeric: true,
    render: (row) => (
      <span className="whitespace-nowrap">{milliseconds(row.meanMilliseconds)}</span>
    ),
    csvValue: (row) => String(row.meanMilliseconds),
  },
  {
    key: "max",
    header: "Maximum",
    isNumeric: true,
    render: (row) => <span className="whitespace-nowrap">{milliseconds(row.maxMilliseconds)}</span>,
    csvValue: (row) => String(row.maxMilliseconds),
  },
  {
    key: "total",
    header: "Total",
    isNumeric: true,
    render: (row) => (
      <span className="whitespace-nowrap">{milliseconds(row.totalMilliseconds)}</span>
    ),
    csvValue: (row) => String(row.totalMilliseconds),
  },
];

/**
 * Les requêtes qui ont pris le plus de temps depuis la dernière remise à zéro du suivi
 * (pg_stat_statements, ADM-12, ADR-018 D1), de tous les services : le texte sans ses valeurs.
 */
export function SlowQueriesCard({ database }: { database: SupervisionDatabaseResponse }) {
  return (
    <Card
      title="Quelles requêtes coûtent le plus ?"
      description="Temps total passé par chaque requête, tous services confondus, depuis la dernière remise à zéro du suivi"
      headingLevel={3}
    >
      {database.isQueryTrackingAvailable ? (
        <DataTable
          caption="Requêtes qui ont pris le plus de temps"
          columns={COLUMNS}
          rows={database.slowQueries}
          getRowId={(row) => `${row.role}-${row.query}`}
          csvFileName="requetes-les-plus-couteuses.csv"
          emptyState={
            <EmptyState
              title="Aucune requête relevée"
              description="Le suivi des requêtes vient d'être remis à zéro."
            />
          }
        />
      ) : (
        <p className="flex items-center gap-2 text-sm text-warning-text">
          <TriangleAlert size={16} aria-hidden="true" />
          Suivi des requêtes indisponible : pg_stat_statements n'est pas activé (task
          db:query-tracking).
        </p>
      )}
    </Card>
  );
}
