import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { twoAssetVolatility } from "../../utils/diagram-formulas";
import { percentText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

const CORRELATION_STEP = 0.05;
const WEIGHT_STEP = 5;
const PERCENT = 100;

/** F-EDU-11 : moins deux actifs bougent ensemble, moins le portefeuille est volatil. */
export function DiversificationDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const volatilityA = values.volatilityA ?? 0;
  const volatilityB = values.volatilityB ?? 0;
  const weightA = values.weightA ?? 0;
  const correlation = values.correlation ?? 0;
  const portfolio = twoAssetVolatility(volatilityA, volatilityB, weightA, correlation);
  const average = (weightA * volatilityA + (PERCENT - weightA) * volatilityB) / PERCENT ** 2;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Corrélation entre A et B"
            value={correlation}
            min={-1}
            max={1}
            step={CORRELATION_STEP}
            onChange={(value) => {
              setValue("correlation", value);
            }}
            valueText={formatNumber(String(correlation), 2)}
          />
          <RangeField
            label="Part de A dans le portefeuille"
            value={weightA}
            min={0}
            max={PERCENT}
            step={WEIGHT_STEP}
            onChange={(value) => {
              setValue("weightA", value);
            }}
            valueText={percentText(weightA, 0)}
            description={`A : volatilité ${percentText(volatilityA, 0)} ; B : ${percentText(volatilityB, 0)}.`}
          />
        </>
      }
      figure={
        <HorizontalBars
          label="Volatilités annuelles"
          bars={[
            {
              key: "a",
              label: "Actif A",
              value: volatilityA / PERCENT,
              valueText: formatRate(String(volatilityA / PERCENT), 1),
            },
            {
              key: "b",
              label: "Actif B",
              value: volatilityB / PERCENT,
              valueText: formatRate(String(volatilityB / PERCENT), 1),
            },
            {
              key: "portefeuille",
              label: "Portefeuille",
              value: portfolio,
              valueText: formatRate(String(portfolio), 1),
            },
          ]}
        />
      }
      results={[
        { label: "Volatilité du portefeuille", value: formatRate(String(portfolio), 1) },
        {
          label: "Sans aucune compensation (corrélation 1)",
          value: formatRate(String(average), 1),
        },
        {
          label: "Risque évité par la diversification",
          value: formatRate(String(average - portfolio), 1),
          tone: average - portfolio > 0.0005 ? "gain" : "neutral",
        },
      ]}
    />
  );
}
