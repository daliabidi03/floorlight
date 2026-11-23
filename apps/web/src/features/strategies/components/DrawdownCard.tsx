import { formatDate, formatDayWithWeekday, formatPercent } from "@/shared/i18n/format";
import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { axisMonth, drawdown } from "../utils/backtest-format";
import { NOT_COMPUTED, underwaterValues } from "../utils/backtest-performance";

const TITLE = "Courbe de drawdown";

/**
 * À chaque séance, de combien la stratégie détaillée est sous son plus haut (EXT-236, série F-STR-14
 * du moteur, EXT-237) : une aire sous zéro, dont le point le plus bas est le drawdown maximal.
 */
export function DrawdownCard({
  strategy,
  symbol,
}: {
  strategy: StrategyResultResponse;
  symbol: string;
}) {
  const performance = strategy.performance;
  if (performance === null) {
    return (
      <Card isPanel title={TITLE} glossaryCode="max-drawdown">
        <EmptyState
          isCompact
          title={NOT_COMPUTED}
          description="Relancez ce backtest pour obtenir la courbe de drawdown."
        />
      </Card>
    );
  }
  const days = strategy.equity.map((point) => point.day);
  const rows = days.map((day, index) => ({ day, depth: performance.drawdown[index] ?? 0 }));
  return (
    <ChartCard
      isPanel
      hasSingleBubble
      title={TITLE}
      glossaryCode="max-drawdown"
      subtitle={`${strategy.name}, écart au plus haut atteint, du ${formatDate(days[0] ?? "")} au ${formatDate(days.at(-1) ?? "")}`}
      takeaway={`Plus forte baisse depuis un sommet : ${drawdown(strategy.metrics.maxDrawdown)}.`}
      dataTable={
        <DataTable
          caption={`${TITLE} : ${strategy.name}`}
          rows={rows}
          getRowId={(row) => row.day}
          csvFileName={`backtest-${symbol}-drawdown.csv`}
          emptyState={<EmptyState isCompact title="Aucune séance" description="Aucune séance." />}
          columns={[
            {
              key: "day",
              header: "Séance",
              render: (row) => formatDate(row.day),
              sortValue: (row) => row.day,
              csvValue: (row) => row.day,
            },
            {
              key: "depth",
              header: "Écart au sommet",
              isNumeric: true,
              render: (row) => drawdown(row.depth),
              sortValue: (row) => row.depth,
              csvValue: (row) => csvDecimal(row.depth),
            },
          ]}
        />
      }
    >
      <LineChart
        label={`${TITLE} : ${strategy.name}`}
        dates={days}
        series={[
          { key: "drawdown", label: "Écart au sommet", values: underwaterValues(performance) },
        ]}
        formatValue={(value) => formatPercent(value)}
        formatAxisValue={(value) => formatPercent(value, 0)}
        formatAxisDate={axisMonth}
        formatDate={formatDayWithWeekday}
        area={{ trend: "down", reference: 0, fillsTo: 0 }}
        height={220}
      />
    </ChartCard>
  );
}
