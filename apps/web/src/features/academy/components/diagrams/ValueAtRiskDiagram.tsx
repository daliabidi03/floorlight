import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { parametricValueAtRisk } from "../../utils/diagram-formulas";
import { amountText, percentText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

type Confidence = "95" | "99";

const CONFIDENCE_OPTIONS: { value: Confidence; label: string }[] = [
  { value: "95", label: "95 %" },
  { value: "99", label: "99 %" },
];
const MIN_VOLATILITY = 0.2;
const MAX_VOLATILITY = 5;
const VOLATILITY_STEP = 0.1;

/** F-EDU-16 : VaR et Expected Shortfall paramétriques à 1 jour ; positives, ce sont des pertes. */
export function ValueAtRiskDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, variant, setVariant, reset, isChanged } = useDiagramValues<Confidence>(
    diagram.parameters,
    diagram.parameters.confidence === 99 ? "99" : "95",
  );
  const currency = diagram.currency;
  const confidence: Confidence = variant ?? "95";
  const portfolioValue = values.portfolioValue ?? 0;
  const dailyVolatility = values.dailyVolatility ?? 0;
  const risk = parametricValueAtRisk(portfolioValue, dailyVolatility, Number(confidence));
  const varLabel = `VaR ${confidence} % à 1 jour`;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <SegmentedControl
            label="Niveau de confiance"
            value={confidence}
            options={CONFIDENCE_OPTIONS}
            onChange={setVariant}
          />
          <RangeField
            label="Volatilité d'une séance"
            value={dailyVolatility}
            min={MIN_VOLATILITY}
            max={MAX_VOLATILITY}
            step={VOLATILITY_STEP}
            onChange={(value) => {
              setValue("dailyVolatility", value);
            }}
            valueText={percentText(dailyVolatility)}
            description={`Portefeuille de ${amountText(portfolioValue, currency, 0)}.`}
          />
        </>
      }
      figure={
        <HorizontalBars
          label="Pertes à 1 jour"
          bars={[
            {
              key: "var",
              label: varLabel,
              value: risk.valueAtRisk,
              valueText: amountText(risk.valueAtRisk, currency),
            },
            {
              key: "es",
              label: `Expected Shortfall ${confidence} %`,
              value: risk.expectedShortfall,
              valueText: amountText(risk.expectedShortfall, currency),
            },
          ]}
        />
      }
      results={[
        { label: varLabel, value: amountText(risk.valueAtRisk, currency), tone: "loss" },
        {
          label: `Expected Shortfall ${confidence} % à 1 jour`,
          value: amountText(risk.expectedShortfall, currency),
          tone: "loss",
        },
        {
          label: "Dépassée en moyenne",
          value: confidence === "95" ? "Une séance sur 20" : "Une séance sur 100",
          isText: true,
        },
      ]}
    />
  );
}
