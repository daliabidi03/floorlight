import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { bondPrice } from "../../utils/diagram-formulas";
import { percentText, signedRatioText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

const MAX_RATE_PERCENT = 12;
const RATE_STEP = 0.1;
const MAX_YEARS = 30;
/** Écart sous lequel l'obligation est dite au pair. */
const PAR_TOLERANCE = 0.005;

function situationOf(price: number, faceValue: number): string {
  if (Math.abs(price - faceValue) < PAR_TOLERANCE) {
    return "Au pair";
  }
  return price < faceValue ? "Sous le pair" : "Au-dessus du pair";
}

/** F-EDU-03 : le prix d'une obligation bouge en sens inverse des taux, d'autant plus qu'elle est longue. */
export function BondPriceDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const faceValue = values.faceValue ?? 0;
  const couponRate = values.couponRate ?? 0;
  const years = values.years ?? 1;
  const marketRate = values.marketRate ?? 0;
  const price = bondPrice(faceValue, couponRate, years, marketRate);
  const change = (price - faceValue) / faceValue;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Taux demandé par le marché"
            value={marketRate}
            min={0}
            max={MAX_RATE_PERCENT}
            step={RATE_STEP}
            onChange={(value) => {
              setValue("marketRate", value);
            }}
            valueText={percentText(marketRate)}
            description={`Coupon fixe de ${percentText(couponRate)} par an.`}
          />
          <RangeField
            label="Années jusqu'à l'échéance"
            value={years}
            min={1}
            max={MAX_YEARS}
            step={1}
            onChange={(value) => {
              setValue("years", value);
            }}
            valueText={`${String(years)} ${years > 1 ? "ans" : "an"}`}
          />
        </>
      }
      figure={
        <HorizontalBars
          label="Prix de l'obligation face à sa valeur nominale"
          bars={[
            {
              key: "nominal",
              label: "Valeur nominale",
              value: faceValue,
              valueText: formatNumber(String(faceValue), 2),
            },
            {
              key: "prix",
              label: "Prix aujourd'hui",
              value: price,
              valueText: formatNumber(String(price), 2),
            },
          ]}
        />
      }
      results={[
        { label: "Prix de l'obligation", value: formatNumber(String(price), 2) },
        {
          label: "Écart à la valeur nominale",
          value: signedRatioText(change, 2),
          tone: toneOf(change),
        },
        { label: "Situation", value: situationOf(price, faceValue), isText: true },
      ]}
    />
  );
}
