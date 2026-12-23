import { formatDayWithWeekday } from "@/shared/i18n/format";
import type { DayActivityResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { type Column, ColumnChart } from "@/shared/ui/charts/ColumnChart";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { count, dayAxisLabel, orderDetails, ordersTakeaway } from "../utils/statistics-text";

const TABLE_COLUMNS: DataTableColumn<DayActivityResponse>[] = [
  {
    key: "day",
    header: "Jour (UTC)",
    render: (day) => formatDayWithWeekday(day.day),
    csvValue: (day) => day.day,
  },
  {
    key: "placed",
    header: "Passés",
    isNumeric: true,
    render: (day) => count(day.ordersPlaced),
    csvValue: (day) => String(day.ordersPlaced),
  },
  {
    key: "filled",
    header: "Exécutés",
    isNumeric: true,
    render: (day) => count(day.ordersFilled),
    csvValue: (day) => String(day.ordersFilled),
  },
  {
    key: "waiting",
    header: "En attente",
    isNumeric: true,
    render: (day) => count(day.ordersPending + day.ordersPartiallyFilled),
    csvValue: (day) => String(day.ordersPending + day.ordersPartiallyFilled),
  },
  {
    key: "expired",
    header: "Expirés",
    isNumeric: true,
    render: (day) => count(day.ordersExpired),
    csvValue: (day) => String(day.ordersExpired),
  },
  {
    key: "cancelled",
    header: "Annulés",
    isNumeric: true,
    render: (day) => count(day.ordersCancelled),
    csvValue: (day) => String(day.ordersCancelled),
  },
  {
    key: "rejected",
    header: "Refusés",
    isNumeric: true,
    render: (day) => count(day.ordersRejected),
    csvValue: (day) => String(day.ordersRejected),
  },
];

/** Ordres passés chaque jour (ADM-11), et ce qu'ils sont devenus. */
export function OrdersPerDayCard({ days }: { days: DayActivityResponse[] }) {
  const columns: Column[] = days.map((day) => ({
    key: day.day,
    axisLabel: dayAxisLabel(day.day),
    title: formatDayWithWeekday(day.day),
    value: day.ordersPlaced,
    details: orderDetails(day),
  }));
  return (
    <ChartCard
      title="Ordres passés par jour"
      subtitle="Nombre d'ordres, selon leur état au moment du calcul · jours UTC · journal des ordres"
      takeaway={ordersTakeaway(days)}
      dataTable={
        <DataTable
          caption="Ordres passés par jour"
          columns={TABLE_COLUMNS}
          rows={[...days].reverse()}
          getRowId={(day) => day.day}
          isDense
          csvFileName="ordres-par-jour.csv"
          emptyState={
            <EmptyState title="Aucun jour" description="La période ne compte aucun jour." />
          }
        />
      }
    >
      {/* Une période sans ordre : une ligne plutôt qu'un graphique plat à zéro (jury d'EXT-242) */}
      {days.some((day) => day.ordersPlaced > 0) ? (
        <ColumnChart label="Ordres passés par jour" columns={columns} formatValue={count} />
      ) : (
        <EmptyState
          isCompact
          title="Aucun ordre sur la période"
          description="Le graphique paraît dès le premier ordre passé."
        />
      )}
    </ChartCard>
  );
}
