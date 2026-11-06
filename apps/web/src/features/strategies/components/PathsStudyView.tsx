import {
  formatDate,
  formatDateTime,
  formatDayWithWeekday,
  formatPercent,
} from "@/shared/i18n/format";
import type { PathsStudyResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { MoreDetails } from "@/shared/ui/MoreDetails";

import { axisAmount, axisMonth, money } from "../utils/backtest-format";
import { drawdownColumns, returnColumns } from "../utils/robustness";
import { StudyHistogramCard } from "./StudyHistogramCard";

interface FanRow {
  day: string;
  low: number;
  median: number;
  high: number;
  actual: number;
}

function fanRows(study: PathsStudyResponse): FanRow[] {
  return study.days.map((day, index) => ({
    day,
    low: study.low[index] ?? 0,
    median: study.median[index] ?? 0,
    high: study.high[index] ?? 0,
    actual: study.actual[index] ?? 0,
  }));
}

/**
 * L'éventail des chemins (EXT-15) : le backtest réel au milieu de ce qui aurait pu arriver. Les
 * chemins sont rééchantillonnés, donc synthétiques ; seul le backtest réel suit l'historique.
 */
export function PathsStudyView({ study }: { study: PathsStudyResponse }) {
  const source = study.sources.map((item) => item.name).join(", ");
  return (
    <div className="flex flex-col gap-6">
      <ChartCard
        title={`${String(study.paths)} chemins possibles pour ${study.strategyName}`}
        subtitle={`En ${study.currency}, sur ${study.symbol}, à partir de ${source}. Calculé le ${formatDateTime(study.createdAt)}.`}
        takeaway={study.sentence}
        actions={<DataBadge kind="synthetic" />}
        dataTable={
          <DataTable<FanRow>
            caption="L'éventail, séance par séance"
            rows={fanRows(study)}
            getRowId={(row) => row.day}
            csvFileName={`eventail-${study.symbol}.csv`}
            emptyState={<EmptyState title="Aucune séance" description="Cet éventail est vide." />}
            columns={[
              {
                key: "day",
                header: "Séance",
                render: (row) => formatDate(row.day),
                sortValue: (row) => row.day,
                csvValue: (row) => row.day,
              },
              ...(["low", "median", "high", "actual"] as const).map((field) => ({
                key: field,
                header: FAN_LABELS[field],
                isNumeric: true,
                render: (row: FanRow) => money(row[field], study.currency),
                sortValue: (row: FanRow) => row[field],
                csvValue: (row: FanRow) => csvDecimal(String(row[field])),
              })),
            ]}
          />
        }
      >
        <LineChart
          key={study.id}
          label={`Éventail de ${String(study.paths)} chemins pour ${study.strategyName}`}
          dates={study.days}
          series={[
            { key: "high", label: FAN_LABELS.high, values: study.high },
            { key: "actual", label: FAN_LABELS.actual, values: study.actual },
            { key: "median", label: FAN_LABELS.median, values: study.median },
            { key: "low", label: FAN_LABELS.low, values: study.low },
          ]}
          formatValue={(value) => money(value, study.currency)}
          formatAxisValue={axisAmount}
          formatAxisDate={axisMonth}
          formatDate={formatDayWithWeekday}
        />
      </ChartCard>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StudyHistogramCard
          title="Rendement final de chaque chemin"
          subtitle={`Part des ${String(study.paths)} chemins dans chaque tranche ; le backtest réel a fait ${formatPercent(study.actualReturn)}.`}
          columns={returnColumns(study.returns)}
        />
        <StudyHistogramCard
          title="Pire baisse de chaque chemin"
          subtitle={`Part des ${String(study.paths)} chemins dans chaque tranche.`}
          columns={drawdownColumns(study.drawdowns)}
        />
      </div>
      <MoreDetails label="Comment ces chemins sont faits">
        <p className="text-sm text-text-muted">
          {study.method} Graine du tirage : {study.seed}.
        </p>
      </MoreDetails>
      <p className="text-sm text-text-muted">{study.disclaimer}</p>
    </div>
  );
}

const FAN_LABELS = {
  low: "5e centile",
  median: "Médiane",
  high: "95e centile",
  actual: "Backtest réel",
} as const;
