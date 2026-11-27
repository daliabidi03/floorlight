import { countOf, type CurrencyCode, formatMoney } from "@/shared/i18n/format";
import type { InstrumentActivityResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { count } from "../utils/statistics-text";

/** Les montants sont dans la devise de cotation de l'instrument. */
function amount(instrument: InstrumentActivityResponse): string {
  return formatMoney(instrument.notional, instrument.currency as CurrencyCode);
}

const TABLE_COLUMNS: DataTableColumn<InstrumentActivityResponse>[] = [
  {
    key: "symbol",
    header: "Instrument",
    render: (row) => row.symbol,
    csvValue: (row) => row.symbol,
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
    render: amount,
    csvValue: (row) => `${row.notional} ${row.currency}`,
  },
];

/** Les instruments les plus traités de la période (ADM-11), par nombre d'exécutions. */
export function TopInstrumentsCard({ instruments }: { instruments: InstrumentActivityResponse[] }) {
  const first = instruments[0];
  return (
    <ChartCard
      title="Instruments les plus traités"
      subtitle="Nombre d'exécutions sur la période · les 10 premiers"
      takeaway={
        first === undefined
          ? "Aucune exécution sur la période."
          : `${first.symbol} est le plus traité : ${countOf(first.executions, "exécution", "exécutions")}, pour ${amount(first)}.`
      }
      dataTable={
        <DataTable
          caption="Instruments les plus traités"
          columns={TABLE_COLUMNS}
          rows={instruments}
          getRowId={(row) => `${row.symbol}-${row.currency}`}
          emptyState={
            <EmptyState
              title="Aucune exécution"
              description="Aucun ordre exécuté sur la période."
            />
          }
        />
      }
    >
      {/* Une période vide : une ligne plutôt qu'une liste de barres vide (jury d'EXT-242) */}
      {instruments.length > 0 ? (
        <HorizontalBars
          label="Instruments les plus traités"
          bars={instruments.map((instrument) => ({
            key: `${instrument.symbol}-${instrument.currency}`,
            label: instrument.symbol,
            value: instrument.executions,
            valueText: countOf(instrument.executions, "exécution", "exécutions"),
          }))}
        />
      ) : (
        <EmptyState
          isCompact
          title="Aucune exécution sur la période"
          description="Les barres paraissent dès le premier ordre exécuté."
        />
      )}
    </ChartCard>
  );
}
