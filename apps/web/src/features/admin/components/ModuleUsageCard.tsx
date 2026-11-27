import type { ModuleUsageResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { MODULE_LABELS, count } from "../utils/statistics-text";

const TABLE_COLUMNS: DataTableColumn<ModuleUsageResponse>[] = [
  {
    key: "module",
    header: "Module",
    render: (row) => MODULE_LABELS[row.module],
    csvValue: (row) => MODULE_LABELS[row.module],
  },
  {
    key: "actions",
    header: "Actions",
    isNumeric: true,
    render: (row) => count(row.actions),
    csvValue: (row) => String(row.actions),
  },
];

/** Usage des modules (ADM-11) : les actions faites par des personnes, rangées par module. */
export function ModuleUsageCard({ modules }: { modules: ModuleUsageResponse[] }) {
  const first = modules[0];
  return (
    <ChartCard
      title="Usage des modules"
      subtitle="Actions faites par des personnes, inscrites au journal d'audit · clients et collaborateurs"
      takeaway={
        first === undefined
          ? "Aucune action sur la période."
          : `Le module le plus utilisé : ${MODULE_LABELS[first.module]}, avec ${count(first.actions)} actions.`
      }
      dataTable={
        <DataTable
          caption="Usage des modules"
          columns={TABLE_COLUMNS}
          rows={modules}
          getRowId={(row) => row.module}
          emptyState={
            <EmptyState title="Aucune action" description="Personne n'a agi sur la période." />
          }
        />
      }
    >
      {/* Une période vide : une ligne plutôt qu'une liste de barres vide (jury d'EXT-242) */}
      {modules.length > 0 ? (
        <HorizontalBars
          label="Usage des modules"
          bars={modules.map((row) => ({
            key: row.module,
            label: MODULE_LABELS[row.module],
            value: row.actions,
            valueText: `${count(row.actions)} actions`,
          }))}
        />
      ) : (
        <EmptyState
          isCompact
          title="Aucune action sur la période"
          description="Les barres paraissent dès la première action inscrite au journal."
        />
      )}
    </ChartCard>
  );
}
