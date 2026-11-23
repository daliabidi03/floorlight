import { formatDate, formatDayWithWeekday } from "@/shared/i18n/format";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { axisAmount, axisMonth, money } from "../utils/backtest-format";
import { comparisonTakeaway, curveOf } from "../utils/backtest-text";

interface CurveRow {
  day: string;
  values: string[];
}

/**
 * Les courbes de valeur des stratégies, superposées (ANA-05) : elles se dessinent de gauche à
 * droite à leur apparition ; la légende masque ou remontre chaque courbe, référence comprise
 * (EXT-232) ; « À retenir » compare la meilleure à l'achat-conservation ; le tableau des valeurs,
 * séance par séance, s'exporte en CSV.
 */
export function EquityCurvesCard({ backtest }: { backtest: BacktestResponse }) {
  const first = backtest.strategies[0];
  const dates = first === undefined ? [] : first.equity.map((point) => point.day);
  const rows: CurveRow[] = dates.map((day, index) => ({
    day,
    values: backtest.strategies.map((strategy) => strategy.equity[index]?.value ?? ""),
  }));
  return (
    <ChartCard
      isPanel
      title="Valeur de chaque stratégie"
      subtitle={`En ${backtest.currency}, à la clôture de chaque séance, du ${formatDate(backtest.firstDay)} au ${formatDate(backtest.lastDay)}, frais compris`}
      takeaway={comparisonTakeaway(backtest.strategies)}
      dataTable={
        <DataTable
          caption="Valeur de chaque stratégie, séance par séance"
          rows={rows}
          getRowId={(row) => row.day}
          csvFileName={`backtest-${backtest.symbol}-courbes.csv`}
          emptyState={
            <EmptyState title="Aucune séance" description="Ce backtest n'a aucune séance." />
          }
          columns={[
            {
              key: "day",
              header: "Séance",
              render: (row) => formatDate(row.day),
              sortValue: (row) => row.day,
              csvValue: (row) => row.day,
            },
            ...backtest.strategies.map((strategy, rank) => ({
              key: strategy.key,
              header: strategy.name,
              isNumeric: true,
              render: (row: CurveRow) => money(row.values[rank] ?? 0, backtest.currency),
              sortValue: (row: CurveRow) => Number(row.values[rank]),
              csvValue: (row: CurveRow) => csvDecimal(row.values[rank]),
            })),
          ]}
        />
      }
    >
      <LineChart
        key={backtest.id}
        label="Valeur de chaque stratégie"
        dates={dates}
        series={backtest.strategies.map((strategy) => ({
          key: strategy.key,
          label: strategy.name,
          values: curveOf(strategy),
        }))}
        formatValue={(value) => money(value, backtest.currency)}
        formatAxisValue={axisAmount}
        formatAxisDate={axisMonth}
        formatDate={formatDayWithWeekday}
        isToggleable
        height={320}
      />
    </ChartCard>
  );
}
