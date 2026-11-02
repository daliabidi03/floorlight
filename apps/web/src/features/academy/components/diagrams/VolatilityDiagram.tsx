import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatPercent } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { dailyRange } from "../../utils/diagram-formulas";
import { amountText, percentText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { PriceLevels } from "./PriceLevels";

const MIN_VOLATILITY = 5;
const MAX_VOLATILITY = 80;

/** F-EDU-09 : de la volatilité annuelle à la variation typique d'une séance et sa plage à 95 %. */
export function VolatilityDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const price = values.price ?? 0;
  const annualVolatility = values.annualVolatility ?? 0;
  const range = dailyRange(price, annualVolatility);
  const plusMinus = (ratio: number) => `±${formatPercent(String(ratio), 2).replace("+", "")}`;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <RangeField
          label="Volatilité annuelle"
          value={annualVolatility}
          min={MIN_VOLATILITY}
          max={MAX_VOLATILITY}
          step={1}
          onChange={(value) => {
            setValue("annualVolatility", value);
          }}
          valueText={percentText(annualVolatility, 0)}
          description={`Un prix de départ de ${amountText(price, currency)}.`}
        />
      }
      figure={
        <PriceLevels
          label="Plage des prix d'une séance"
          levels={[
            {
              key: "haut-95",
              label: "Haut de la plage à 95 %",
              price: price * (1 + range.range95),
              priceText: amountText(price * (1 + range.range95), currency),
              tone: "gain",
            },
            {
              key: "prix",
              label: "Prix de départ",
              price,
              priceText: amountText(price, currency),
              tone: "neutral",
            },
            {
              key: "bas-95",
              label: "Bas de la plage à 95 %",
              price: price * (1 - range.range95),
              priceText: amountText(price * (1 - range.range95), currency),
              tone: "loss",
            },
          ]}
        />
      }
      results={[
        { label: "Volatilité d'une séance (σ / √252)", value: plusMinus(range.dailyVolatility) },
        {
          label: "Variation typique d'une séance",
          value: `±${amountText(range.typicalMove, currency)}`,
        },
        { label: "Plage à 95 % (loi normale)", value: plusMinus(range.range95) },
      ]}
    />
  );
}
