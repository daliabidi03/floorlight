import { type CurrencyCode, formatDayWithWeekday, formatMoney } from "@/shared/i18n/format";
import type {
  CurrencyVolumeResponse,
  DayVolumeResponse,
} from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { count } from "../utils/statistics-text";

const TOTAL_COLUMNS: DataTableColumn<CurrencyVolumeResponse>[] = [
  {
    key: "currency",
    header: "Devise",
    render: (row) => row.currency,
    csvValue: (row) => row.currency,
  },
  {
    key: "executions",
    header: "Exécutions",
    isNumeric: true,
    render: (row) => count(row.executions),
    csvValue: (row) => String(row.executions),
  },
  {
    key: "notional",
    header: "Montant échangé",
    isNumeric: true,
    render: (row) => formatMoney(row.notional, row.currency as CurrencyCode),
    csvValue: (row) => row.notional,
  },
];

const DAY_COLUMNS: DataTableColumn<DayVolumeResponse>[] = [
  {
    key: "day",
    header: "Jour (UTC)",
    render: (row) => formatDayWithWeekday(row.day),
    csvValue: (row) => row.day,
  },
  ...TOTAL_COLUMNS.map((column) => ({
    ...column,
    render: (row: DayVolumeResponse) => column.render(row),
    csvValue: (row: DayVolumeResponse) => column.csvValue?.(row) ?? "",
  })),
];

/**
 * Montants échangés (ADM-11) : devise par devise, puisque des devises différentes ne
 * s'additionnent pas ; le détail jour par jour à la demande.
 */
export function TradedAmountsCard({
  totals,
  days,
}: {
  totals: CurrencyVolumeResponse[];
  days: DayVolumeResponse[];
}) {
  return (
    <Card
      title="Montants échangés"
      description="Somme des exécutions de la période dans chaque devise de cotation"
      headingLevel={3}
    >
      <div className="flex flex-col gap-3">
        <DataTable
          caption="Montants échangés par devise"
          columns={TOTAL_COLUMNS}
          rows={totals}
          getRowId={(row) => row.currency}
          csvFileName="montants-par-devise.csv"
          emptyState={
            <EmptyState
              title="Aucune exécution"
              description="Aucun ordre exécuté sur la période."
            />
          }
        />
        {days.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-text-muted hover:text-text">
              Jour par jour
            </summary>
            <div className="mt-3">
              <DataTable
                caption="Montants échangés par jour et par devise"
                columns={DAY_COLUMNS}
                rows={[...days].reverse()}
                getRowId={(row) => `${row.day}-${row.currency}`}
                csvFileName="montants-par-jour.csv"
                emptyState={null}
              />
            </div>
          </details>
        )}
      </div>
    </Card>
  );
}
