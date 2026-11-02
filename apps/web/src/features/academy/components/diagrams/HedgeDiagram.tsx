import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { hedgedResult } from "../../utils/diagram-formulas";
import { amountText, percentText, signedAmountText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { SignedBars } from "./SignedBars";

const HEDGE_STEP = 5;
const MOVE_RANGE = { min: -10, max: 10, step: 0.5 };
const PERCENT = 100;

/** F-EDU-21 : une couverture gagne ce que l'exposition perd, et l'inverse, à hauteur de son ratio. */
export function HedgeDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const positionValue = values.positionValue ?? 0;
  const hedgeRatio = values.hedgeRatio ?? 0;
  const marketMove = values.marketMove ?? 0;
  const result = hedgedResult(positionValue, hedgeRatio, marketMove);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Part couverte"
            value={hedgeRatio}
            min={0}
            max={PERCENT}
            step={HEDGE_STEP}
            onChange={(value) => {
              setValue("hedgeRatio", value);
            }}
            valueText={percentText(hedgeRatio, 0)}
            description={`Exposition de ${amountText(positionValue, currency, 0)}.`}
          />
          <RangeField
            label="Mouvement du marché"
            value={marketMove}
            {...MOVE_RANGE}
            onChange={(value) => {
              setValue("marketMove", value);
            }}
            valueText={`${marketMove > 0 ? "+" : marketMove < 0 ? "−" : ""}${percentText(Math.abs(marketMove))}`}
          />
        </>
      }
      figure={
        <SignedBars
          label="Exposition, couverture et résultat net"
          bars={[
            {
              key: "exposition",
              label: "Exposition",
              value: result.unhedged,
              valueText: signedAmountText(result.unhedged, currency),
            },
            {
              key: "couverture",
              label: "Couverture",
              value: result.hedge,
              valueText: signedAmountText(result.hedge, currency),
            },
            {
              key: "net",
              label: "Net",
              value: result.net,
              valueText: signedAmountText(result.net, currency),
            },
          ]}
        />
      }
      results={[
        {
          label: "Sans couverture",
          value: signedAmountText(result.unhedged, currency),
          tone: toneOf(result.unhedged),
        },
        {
          label: "Avec la couverture",
          value: signedAmountText(result.net, currency),
          tone: toneOf(result.net),
        },
      ]}
    />
  );
}
