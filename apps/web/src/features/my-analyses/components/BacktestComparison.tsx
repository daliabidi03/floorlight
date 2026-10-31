import { useState } from "react";

import { formatDayWithWeekday, formatNumber } from "@/shared/i18n/format";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Notice } from "@/shared/ui/Notice";

import { MetricsComparisonTable } from "@/features/strategies/components/MetricsComparisonTable";
import { axisMonth } from "@/features/strategies/utils/backtest-format";

import {
  baseHundredCurves,
  comparisonTakeaway,
  defaultSeriesKeys,
  haveSameBasis,
  haveSamePeriod,
  seriesCandidates,
} from "../utils/comparison";
import { ComparedSeriesPicker } from "./ComparedSeriesPicker";

interface CurveRow {
  day: string;
  values: (number | null)[];
}

/** Un indice en base 100, à une décimale : « 112,1 ». */
function indexText(value: number): string {
  return formatNumber(value, 1);
}

/**
 * La comparaison de backtests enregistrés (UI-09) : des courbes choisies, ramenées à 100 au départ
 * pour que des capitaux différents se comparent, puis leurs mesures côte à côte. Des périodes
 * ou des devises différentes sont signalées, jamais cachées.
 */
export function BacktestComparison({ backtests }: { backtests: BacktestResponse[] }) {
  const candidates = seriesCandidates(backtests);
  const [chosenKeys, setChosenKeys] = useState(() => defaultSeriesKeys(backtests));
  const chosen = candidates.filter((candidate) => chosenKeys.includes(candidate.key));
  const curves = baseHundredCurves(chosen);
  const rows: CurveRow[] = curves.dates.map((day, index) => ({
    day,
    values: curves.values.map((values) => values[index] ?? null),
  }));
  const chosenBacktests = backtests.filter((backtest) =>
    chosen.some((series) => series.backtest.id === backtest.id),
  );
  const areAmountsComparable = haveSameBasis(chosenBacktests);
  return (
    <div className="flex flex-col gap-6">
      <ComparedSeriesPicker
        backtests={backtests}
        candidates={candidates}
        chosenKeys={chosenKeys}
        onChange={setChosenKeys}
      />
      {!haveSamePeriod(backtests) && (
        <Notice tone="info" title="Périodes différentes">
          Chaque courbe ne couvre que les séances de son backtest : les rendements ne portent pas
          sur les mêmes jours.
        </Notice>
      )}
      {chosen.length === 0 ? (
        <EmptyState
          title="Aucune courbe choisie"
          description="Cochez au moins une stratégie ci-dessus pour la voir sur le graphique."
        />
      ) : (
        <>
          <ChartCard
            title="Valeur de chaque courbe, en base 100"
            subtitle="100 = capital de départ de son backtest ; à la clôture de chaque séance, frais compris"
            takeaway={comparisonTakeaway(chosen)}
            dataTable={
              <DataTable
                caption="Valeur de chaque courbe en base 100, séance par séance"
                rows={rows}
                getRowId={(row) => row.day}
                csvFileName="comparaison-backtests-courbes.csv"
                emptyState={<EmptyState title="Aucune séance" description="Rien à comparer." />}
                columns={[
                  {
                    key: "day",
                    header: "Séance",
                    render: (row) => formatDayWithWeekday(row.day),
                    sortValue: (row) => row.day,
                    csvValue: (row) => row.day,
                  },
                  ...chosen.map((series, rank) => ({
                    key: series.key,
                    header: series.label,
                    isNumeric: true,
                    render: (row: CurveRow) => {
                      const value = row.values[rank];
                      return value === null || value === undefined ? "—" : indexText(value);
                    },
                    csvValue: (row: CurveRow) => csvDecimal(row.values[rank]?.toFixed(2)),
                  })),
                ]}
              />
            }
          >
            <LineChart
              key={chosenKeys.join()}
              label="Valeur de chaque courbe, en base 100"
              dates={curves.dates}
              series={chosen.map((series, rank) => ({
                key: series.key,
                label: series.label,
                values: curves.values[rank] ?? [],
              }))}
              formatValue={indexText}
              formatAxisValue={(value) => formatNumber(value, 0)}
              formatAxisDate={axisMonth}
              formatDate={formatDayWithWeekday}
            />
          </ChartCard>
          <Card
            title="Mesures des courbes comparées"
            description={
              areAmountsComparable
                ? "Même devise et même capital : tout se compare."
                : "Devises ou capitaux différents : les montants sont donnés, seuls les rendements et les risques sont comparés."
            }
            headingLevel={3}
          >
            <MetricsComparisonTable
              caption="Mesures des courbes comparées"
              columns={chosen.map((series) => ({
                key: series.key,
                header: series.label,
                metrics: series.strategy.metrics,
                currency: series.backtest.currency,
              }))}
              csvFileName="comparaison-backtests-mesures.csv"
              areAmountsComparable={areAmountsComparable}
            />
          </Card>
        </>
      )}
    </div>
  );
}
