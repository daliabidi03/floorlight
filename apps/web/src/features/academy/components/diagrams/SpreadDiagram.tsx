import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { spreadCost } from "../../utils/diagram-formulas";
import { amountText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { PriceLevels } from "./PriceLevels";

const PRICE_STEP = 0.01;
/** Fourchette la plus large proposée : 2 % du prix acheteur. */
const MAX_SPREAD_RATIO = 0.02;
const QUANTITY_STEP = 10;
const MAX_QUANTITY = 1000;

/** F-EDU-06 : la fourchette entre prix acheteur et prix vendeur, et ce qu'elle coûte. */
export function SpreadDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const bid = values.bid ?? 0;
  const ask = values.ask ?? 0;
  const quantity = values.quantity ?? 0;
  const cost = spreadCost(bid, ask, quantity);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Prix vendeur (à l'achat)"
            value={ask}
            min={Math.round((bid + PRICE_STEP) * 100) / 100}
            max={Math.round(bid * (1 + MAX_SPREAD_RATIO) * 100) / 100}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("ask", value);
            }}
            valueText={amountText(ask, currency)}
            description={`Prix acheteur (à la vente) : ${amountText(bid, currency)}.`}
          />
          <RangeField
            label="Quantité"
            value={quantity}
            min={QUANTITY_STEP}
            max={MAX_QUANTITY}
            step={QUANTITY_STEP}
            onChange={(value) => {
              setValue("quantity", value);
            }}
            valueText={`${formatNumber(String(quantity), 0)} actions`}
          />
        </>
      }
      figure={
        <PriceLevels
          label="Les deux prix et leur milieu"
          levels={[
            {
              key: "vendeur",
              label: "Prix vendeur",
              price: ask,
              priceText: amountText(ask, currency),
              tone: "loss",
            },
            {
              key: "milieu",
              label: "Prix moyen",
              price: cost.mid,
              priceText: amountText(cost.mid, currency, 3),
              tone: "neutral",
            },
            {
              key: "acheteur",
              label: "Prix acheteur",
              price: bid,
              priceText: amountText(bid, currency),
              tone: "gain",
            },
          ]}
        />
      }
      results={[
        { label: "Fourchette", value: amountText(cost.spread, currency) },
        {
          label: "En points de base du prix moyen",
          value: `${formatNumber(String(cost.spreadBps), 1)} pb`,
        },
        {
          label: "Coût d'un achat puis d'une revente immédiate",
          value: amountText(cost.roundTripCost, currency),
          tone: "loss",
        },
      ]}
    />
  );
}
