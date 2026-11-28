import { formatDayWithWeekday } from "@/shared/i18n/format";
import type { DayActivityResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { type Column, ColumnChart } from "@/shared/ui/charts/ColumnChart";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { activeClientsTakeaway, count, dayAxisLabel } from "../utils/statistics-text";

const TABLE_COLUMNS: DataTableColumn<DayActivityResponse>[] = [
  {
    key: "day",
    header: "Jour (UTC)",
    render: (day) => formatDayWithWeekday(day.day),
    csvValue: (day) => day.day,
  },
  {
    key: "clients",
    header: "Clients actifs",
    isNumeric: true,
    render: (day) => count(day.activeClients),
    csvValue: (day) => String(day.activeClients),
  },
];

/** Clients actifs chaque jour (ADM-11) : au moins une action faite par eux-mêmes. */
export function ActiveClientsCard({ days }: { days: DayActivityResponse[] }) {
  const columns: Column[] = days.map((day) => ({
    key: day.day,
    axisLabel: dayAxisLabel(day.day),
    title: formatDayWithWeekday(day.day),
    value: day.activeClients,
  }));
  return (
    <ChartCard
      title="Clients actifs par jour"
      subtitle="Clients avec au moins une action faite par eux-mêmes (connexion, ordre, portefeuille…) · jours UTC · journal d'audit"
      takeaway={activeClientsTakeaway(days)}
      dataTable={
        <DataTable
          caption="Clients actifs par jour"
          columns={TABLE_COLUMNS}
          rows={[...days].reverse()}
          getRowId={(day) => day.day}
          csvFileName="clients-actifs-par-jour.csv"
          emptyState={
            <EmptyState title="Aucun jour" description="La période ne compte aucun jour." />
          }
        />
      }
    >
      {/* Une période sans client actif : une ligne plutôt qu'un graphique plat à zéro (EXT-242) */}
      {days.some((day) => day.activeClients > 0) ? (
        <ColumnChart label="Clients actifs par jour" columns={columns} formatValue={count} />
      ) : (
        <EmptyState
          isCompact
          title="Aucun client actif sur la période"
          description="Le graphique paraît dès la première action d'un client."
        />
      )}
    </ChartCard>
  );
}
