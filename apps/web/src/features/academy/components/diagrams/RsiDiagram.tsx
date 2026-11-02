import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { RSI_OVERBOUGHT, RSI_OVERSOLD, relativeStrengthIndex } from "../../utils/diagram-formulas";
import { DiagramFrame } from "./DiagramFrame";
import { RsiGauge } from "./RsiGauge";

const MAX_AVERAGE_MOVE = 3;
const MOVE_STEP = 0.05;

function zoneOf(rsi: number): string {
  if (rsi > RSI_OVERBOUGHT) {
    return "Suracheté (au-dessus de 70)";
  }
  return rsi < RSI_OVERSOLD ? "Survendu (sous 30)" : "Zone neutre (entre 30 et 70)";
}

/** F-EDU-15 : le RSI compare la hausse moyenne et la baisse moyenne récentes. */
export function RsiDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const averageGain = values.averageGain ?? 0;
  const averageLoss = values.averageLoss ?? 0;
  const rsi = relativeStrengthIndex(averageGain, averageLoss);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Hausse moyenne sur 14 séances"
            value={averageGain}
            min={0}
            max={MAX_AVERAGE_MOVE}
            step={MOVE_STEP}
            onChange={(value) => {
              setValue("averageGain", value);
            }}
            valueText={formatNumber(String(averageGain), 2)}
          />
          <RangeField
            label="Baisse moyenne sur 14 séances"
            value={averageLoss}
            min={0}
            max={MAX_AVERAGE_MOVE}
            step={MOVE_STEP}
            onChange={(value) => {
              setValue("averageLoss", value);
            }}
            valueText={formatNumber(String(averageLoss), 2)}
          />
        </>
      }
      figure={<RsiGauge value={rsi} />}
      results={[
        {
          label: "RS (hausse moyenne / baisse moyenne)",
          value:
            averageLoss === 0 ? "Sans baisse" : formatNumber(String(averageGain / averageLoss), 2),
        },
        { label: "RSI", value: formatNumber(String(rsi), 1) },
        { label: "Zone", value: zoneOf(rsi), isText: true },
      ]}
    />
  );
}
