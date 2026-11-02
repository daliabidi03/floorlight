import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { candleParts } from "../../utils/diagram-formulas";
import { DiagramFrame } from "./DiagramFrame";
import { CandleFigure } from "./CandleFigure";

const PRICE_STEP = 0.05;
/** Prix proposés : de 10 % sous le plus bas à 10 % au-dessus du plus haut de l'exemple. */
const RANGE_RATIO = 0.1;
const FIELDS = [
  { name: "open", label: "Ouverture" },
  { name: "high", label: "Plus haut" },
  { name: "low", label: "Plus bas" },
  { name: "close", label: "Clôture" },
] as const;

function directionOf(open: number, close: number): string {
  if (close > open) {
    return "Haussière : la clôture dépasse l'ouverture";
  }
  return close < open ? "Baissière : la clôture est sous l'ouverture" : "Sans variation";
}

/** F-EDU-13 : une bougie, son corps et ses mèches, redessinés à chaque prix. */
export function CandlestickDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const example = diagram.parameters;
  const min = Math.floor(Math.min(...Object.values(example)) * (1 - RANGE_RATIO) * 10) / 10;
  const max = Math.ceil(Math.max(...Object.values(example)) * (1 + RANGE_RATIO) * 10) / 10;
  const open = values.open ?? 0;
  const high = values.high ?? 0;
  const low = values.low ?? 0;
  const close = values.close ?? 0;
  const candle = candleParts(open, high, low, close);
  const priceText = (value: number) => formatNumber(String(value), 2);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={FIELDS.map((field) => (
        <RangeField
          key={field.name}
          label={field.label}
          value={values[field.name] ?? 0}
          min={min}
          max={max}
          step={PRICE_STEP}
          onChange={(value) => {
            setValue(field.name, value);
          }}
          valueText={priceText(values[field.name] ?? 0)}
        />
      ))}
      figure={<CandleFigure open={open} high={high} low={low} close={close} />}
      results={
        candle.isValid
          ? [
              {
                label: "Bougie",
                value: directionOf(open, close),
                tone: close > open ? "gain" : close < open ? "loss" : "neutral",
                isText: true,
              },
              { label: "Corps", value: priceText(candle.body) },
              { label: "Mèche haute", value: priceText(candle.upperWick) },
              { label: "Mèche basse", value: priceText(candle.lowerWick) },
            ]
          : [
              {
                label: "Bougie impossible",
                value:
                  "Le plus haut doit dépasser l'ouverture et la clôture, le plus bas être en dessous.",
                tone: "loss",
                isText: true,
              },
            ]
      }
    />
  );
}
