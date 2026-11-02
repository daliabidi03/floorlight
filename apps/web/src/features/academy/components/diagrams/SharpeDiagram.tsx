import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { sharpeRatio } from "../../utils/diagram-formulas";
import { percentText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

const RETURN_RANGE = { min: -10, max: 30, step: 0.5 };
const VOLATILITY_RANGE = { min: 1, max: 50, step: 0.5 };
const RISK_FREE_RANGE = { min: 0, max: 10, step: 0.25 };

/** F-EDU-17 : le ratio de Sharpe, rendement en plus du taux sans risque par unité de volatilité. */
export function SharpeDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const annualReturn = values.annualReturn ?? 0;
  const annualVolatility = values.annualVolatility ?? 0;
  const riskFreeRate = values.riskFreeRate ?? 0;
  const ratio = sharpeRatio(annualReturn, annualVolatility, riskFreeRate);
  const excess = annualReturn - riskFreeRate;
  const signed = (percent: number) =>
    `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${percentText(Math.abs(percent))}`;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Rendement annuel"
            value={annualReturn}
            {...RETURN_RANGE}
            onChange={(value) => {
              setValue("annualReturn", value);
            }}
            valueText={signed(annualReturn)}
          />
          <RangeField
            label="Volatilité annuelle"
            value={annualVolatility}
            {...VOLATILITY_RANGE}
            onChange={(value) => {
              setValue("annualVolatility", value);
            }}
            valueText={percentText(annualVolatility)}
          />
          <RangeField
            label="Taux sans risque"
            value={riskFreeRate}
            {...RISK_FREE_RANGE}
            onChange={(value) => {
              setValue("riskFreeRate", value);
            }}
            valueText={percentText(riskFreeRate, 2)}
          />
        </>
      }
      results={[
        {
          label: "Rendement en plus du taux sans risque",
          value: signed(excess),
          tone: toneOf(excess),
        },
        {
          label: "Ratio de Sharpe",
          value: ratio === null ? "—" : formatNumber(String(ratio), 2),
          tone: ratio === null ? "neutral" : toneOf(ratio),
        },
      ]}
    />
  );
}
