import { useState } from "react";

import { formatRate } from "@/shared/i18n/format";
import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { SelectField } from "@/shared/ui/SelectField";

import {
  chartedLines,
  indicatorChoices,
  trajectoryDates,
  trajectoryLines,
  trajectoryTakeaway,
  trajectoryYear,
  type TrajectoryLine,
} from "../utils/stress-results";

const RATE_DIGITS = 1;

/** Trajectoires par indicateur (ST-RES-02, ST-RES-04) : une courbe par banque, du départ à la fin. */
export function IndicatorTrajectories({ run }: { run: StressRunResponse }) {
  const choices = indicatorChoices(run);
  const [code, setCode] = useState("SOLVENCY_RATIO");
  const label = choices.find((item) => item.code === code)?.label ?? "";
  const dates = trajectoryDates(run);
  const lines = trajectoryLines(run, code);
  const charted = chartedLines(lines);
  const isPartial = charted.length < lines.length;
  return (
    <ChartCard
      title="Comment chaque indicateur évolue"
      actions={<DataBadge kind="simulated" />}
      subtitle={`${label}, en %, de fin ${String(run.baseYear)} à fin ${String(run.years.at(-1) ?? run.baseYear)}.${isPartial ? ` Les ${String(charted.length)} banques qui bougent le plus ; toutes sont dans les données.` : ""}`}
      takeaway={trajectoryTakeaway(run, code)}
      dataTable={
        <DataTable<TrajectoryLine>
          caption={`${label} : trajectoires`}
          rows={lines}
          getRowId={(line) => line.key}
          emptyState={null}
          columns={[
            { key: "bank", header: "Banque", render: (line) => line.label },
            ...dates.map((day, index) => ({
              key: day,
              header: trajectoryYear(day),
              isNumeric: true,
              render: (line: TrajectoryLine) => formatRate(line.values[index] ?? 0, RATE_DIGITS),
            })),
          ]}
        />
      }
    >
      <div className="max-w-sm">
        <SelectField
          label="Indicateur"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
          options={choices.map((item) => ({ value: item.code, label: item.label }))}
        />
      </div>
      <LineChart
        label={`${label} de chaque banque sous le scénario`}
        dates={dates}
        series={charted}
        formatValue={(value) => formatRate(value, RATE_DIGITS)}
        formatAxisValue={(value) => formatRate(value, RATE_DIGITS)}
        formatAxisDate={trajectoryYear}
        formatDate={trajectoryYear}
        keyboardHint="Flèches gauche et droite : une année à la fois."
      />
    </ChartCard>
  );
}
