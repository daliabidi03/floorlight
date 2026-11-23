import { formatPercent } from "@/shared/i18n/format";
import type { StrategyResultResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { ColumnChart } from "@/shared/ui/charts/ColumnChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import {
  monthlyColumns,
  monthsBalance,
  monthsTakeaway,
  monthTitle,
  NOT_COMPUTED,
} from "../utils/backtest-performance";

const TITLE = "Rendement mensuel";

/**
 * Le rendement de chaque mois de la stratégie détaillée (EXT-236, mesure F-STR-10 calculée par le
 * moteur, EXT-237) : des colonnes vers le haut ou vers le bas, le signe dans l'infobulle et le
 * tableau. Un backtest calculé avant la mesure le dit.
 */
export function MonthlyReturnsCard({
  strategy,
  symbol,
}: {
  strategy: StrategyResultResponse;
  symbol: string;
}) {
  const performance = strategy.performance;
  if (performance === null) {
    return (
      <Card isPanel title={TITLE} glossaryCode="monthly-return">
        <EmptyState
          isCompact
          title={NOT_COMPUTED}
          description="Relancez ce backtest pour obtenir le rendement de chaque mois."
        />
      </Card>
    );
  }
  return (
    <ChartCard
      isPanel
      hasSingleBubble
      title={TITLE}
      glossaryCode="monthly-return"
      subtitle={`${strategy.name}, de la fin d'un mois à la fin du suivant, frais compris`}
      takeaway={monthsTakeaway(monthsBalance(performance))}
      dataTable={
        <DataTable
          caption={`${TITLE} : ${strategy.name}`}
          rows={performance.monthlyReturns}
          getRowId={(month) => month.month}
          csvFileName={`backtest-${symbol}-rendement-mensuel.csv`}
          emptyState={
            <EmptyState isCompact title="Aucun mois" description="Période trop courte." />
          }
          columns={[
            {
              key: "month",
              header: "Mois",
              render: (month) => monthTitle(month.month),
              sortValue: (month) => month.month,
              csvValue: (month) => month.month,
            },
            {
              key: "return",
              header: "Rendement",
              isNumeric: true,
              render: (month) => formatPercent(month.simpleReturn),
              sortValue: (month) => month.simpleReturn,
              csvValue: (month) => csvDecimal(month.simpleReturn),
            },
          ]}
        />
      }
    >
      <ColumnChart
        isSigned
        label={`${TITLE} : ${strategy.name}`}
        columns={monthlyColumns(performance)}
        formatValue={(value) => formatPercent(value)}
        height={220}
      />
    </ChartCard>
  );
}
