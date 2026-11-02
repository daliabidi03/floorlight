import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { simpleMovingAverage } from "../../utils/diagram-formulas";
import { DiagramFrame } from "./DiagramFrame";

const MIN_SHORT_PERIOD = 2;
const MIN_GAP = 1;

function sessionText(index: string): string {
  return `séance ${index}`;
}

/** F-EDU-14 : deux moyennes mobiles sur une série d'illustration, et leur signal. */
export function MovingAverageDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const series = diagram.series;
  const shortPeriod = values.shortPeriod ?? MIN_SHORT_PERIOD;
  const longPeriod = values.longPeriod ?? series.length;
  const shortAverage = simpleMovingAverage(series, shortPeriod);
  const longAverage = simpleMovingAverage(series, longPeriod);
  const lastShort = shortAverage.at(-1) ?? null;
  const lastLong = longAverage.at(-1) ?? null;
  const sessions = series.map((_, index) => String(index + 1));
  const value = (number: number | null) =>
    number === null ? "—" : formatNumber(String(number), 2);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      isSynthetic
      controls={
        <>
          <RangeField
            label="Moyenne courte"
            value={shortPeriod}
            min={MIN_SHORT_PERIOD}
            max={longPeriod - MIN_GAP}
            step={1}
            onChange={(period) => {
              setValue("shortPeriod", period);
            }}
            valueText={`${String(shortPeriod)} séances`}
          />
          <RangeField
            label="Moyenne longue"
            value={longPeriod}
            min={shortPeriod + MIN_GAP}
            max={series.length}
            step={1}
            onChange={(period) => {
              setValue("longPeriod", period);
            }}
            valueText={`${String(longPeriod)} séances`}
          />
        </>
      }
      figure={
        <LineChart
          label="Clôtures d'illustration et leurs moyennes mobiles"
          dates={sessions}
          series={[
            { key: "clotures", label: "Clôtures", values: series },
            {
              key: "courte",
              label: `Moyenne ${String(shortPeriod)} séances`,
              values: shortAverage,
            },
            { key: "longue", label: `Moyenne ${String(longPeriod)} séances`, values: longAverage },
          ]}
          formatValue={(number) => formatNumber(String(number), 2)}
          formatAxisValue={(number) => formatNumber(String(number), 0)}
          formatAxisDate={sessionText}
          formatDate={sessionText}
          height={220}
          keyboardHint="Les flèches passent d'une séance d'illustration à l'autre."
        />
      }
      results={[
        { label: "Dernière clôture", value: value(series.at(-1) ?? null) },
        { label: `Moyenne sur ${String(shortPeriod)} séances`, value: value(lastShort) },
        { label: `Moyenne sur ${String(longPeriod)} séances`, value: value(lastLong) },
        {
          label: "Signal",
          value:
            lastShort === null || lastLong === null
              ? "—"
              : lastShort > lastLong
                ? "Tendance haussière : la courte est au-dessus"
                : "Tendance baissière : la courte est en dessous",
          tone: lastShort !== null && lastLong !== null && lastShort > lastLong ? "gain" : "loss",
          isText: true,
        },
      ]}
    />
  );
}
