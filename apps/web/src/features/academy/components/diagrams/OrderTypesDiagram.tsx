import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { limitOrderStatus } from "../../utils/diagram-formulas";
import { amountText, signedRatioText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { PriceLevels } from "./PriceLevels";

type Side = "BUY" | "SELL";

const SIDE_OPTIONS: { value: Side; label: string }[] = [
  { value: "BUY", label: "Achat" },
  { value: "SELL", label: "Vente" },
];
const PRICE_STEP = 0.01;
/** Limites proposées : jusqu'à 10 % de part et d'autre du dernier cours. */
const LIMIT_RANGE_RATIO = 0.1;

/** F-EDU-07 : un ordre à cours limité s'exécute tout de suite ou attend un mouvement du marché. */
export function OrderTypesDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, variant, setVariant, reset, isChanged } = useDiagramValues<Side>(
    diagram.parameters,
    diagram.variant === "SELL" ? "SELL" : "BUY",
  );
  const currency = diagram.currency;
  const side: Side = variant ?? "BUY";
  const lastPrice = values.lastPrice ?? 0;
  const limitPrice = values.limitPrice ?? 0;
  const status = limitOrderStatus(lastPrice, limitPrice, side);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <SegmentedControl
            label="Sens de l'ordre"
            value={side}
            options={SIDE_OPTIONS}
            onChange={setVariant}
          />
          <RangeField
            label={side === "BUY" ? "Prix maximal d'achat" : "Prix minimal de vente"}
            value={limitPrice}
            min={Math.round(lastPrice * (1 - LIMIT_RANGE_RATIO) * 100) / 100}
            max={Math.round(lastPrice * (1 + LIMIT_RANGE_RATIO) * 100) / 100}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("limitPrice", value);
            }}
            valueText={amountText(limitPrice, currency)}
            description={`Dernier cours : ${amountText(lastPrice, currency)}.`}
          />
        </>
      }
      figure={
        <PriceLevels
          label="Le dernier cours et la limite de l'ordre"
          levels={[
            {
              key: "cours",
              label: "Dernier cours",
              price: lastPrice,
              priceText: amountText(lastPrice, currency),
              tone: "neutral",
            },
            {
              key: "limite",
              label: "Limite de l'ordre",
              price: limitPrice,
              priceText: amountText(limitPrice, currency),
              tone: "accent",
            },
          ]}
        />
      }
      results={[
        {
          label: "L'ordre",
          value: status.isExecutableNow ? "S'exécute tout de suite" : "Attend dans le carnet",
          tone: status.isExecutableNow ? "gain" : "neutral",
          isText: true,
        },
        {
          label: status.isExecutableNow ? "Écart à la limite" : "Mouvement attendu du cours",
          value: signedRatioText(status.requiredMove, 2),
        },
      ]}
    />
  );
}
