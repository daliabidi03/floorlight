import { LIMIT_KIND_LABELS } from "@/features/portfolios/utils/limit-labels";
import type { AlertCountResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { count } from "../utils/statistics-text";

/** Une sorte de limite que l'interface ne connaît pas encore garde son code. */
const KIND_LABELS: Partial<Record<string, string>> = LIMIT_KIND_LABELS;

function kindLabel(alert: AlertCountResponse): string {
  return KIND_LABELS[alert.kind] ?? alert.kind;
}

const TABLE_COLUMNS: DataTableColumn<AlertCountResponse>[] = [
  { key: "kind", header: "Limite dépassée", render: kindLabel, csvValue: kindLabel },
  {
    key: "opened",
    header: "Alertes ouvertes",
    isNumeric: true,
    render: (row) => count(row.opened),
    csvValue: (row) => String(row.opened),
  },
];

/** Alertes de risque ouvertes sur la période (ADM-11, RSK-04), par limite dépassée. */
export function RiskAlertsCard({ alerts }: { alerts: AlertCountResponse[] }) {
  const total = alerts.reduce((sum, alert) => sum + alert.opened, 0);
  // Les alertes arrivent de la plus fréquente à la moins fréquente
  const mostFrequent = alerts[0];
  return (
    <ChartCard
      title="Alertes de risque"
      subtitle="Alertes ouvertes sur la période, par limite dépassée"
      takeaway={
        mostFrequent === undefined
          ? "Aucune limite dépassée sur la période."
          : `${count(total)} alertes ouvertes, la plupart pour : ${kindLabel(mostFrequent)}.`
      }
      dataTable={
        <DataTable
          caption="Alertes de risque"
          columns={TABLE_COLUMNS}
          rows={alerts}
          getRowId={(row) => row.kind}
          emptyState={
            <EmptyState
              title="Aucune alerte"
              description="Aucune limite dépassée sur la période."
            />
          }
        />
      }
    >
      {/* Une période vide : une ligne plutôt qu'une liste de barres vide (jury d'EXT-242) */}
      {alerts.length > 0 ? (
        <HorizontalBars
          label="Alertes de risque"
          bars={alerts.map((alert) => ({
            key: alert.kind,
            label: kindLabel(alert),
            value: alert.opened,
            valueText: `${count(alert.opened)} alertes`,
          }))}
        />
      ) : (
        <EmptyState
          isCompact
          title="Aucune alerte sur la période"
          description="Les barres paraissent dès la première limite dépassée."
        />
      )}
    </ChartCard>
  );
}
