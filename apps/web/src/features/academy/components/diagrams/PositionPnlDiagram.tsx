import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { positionPnl } from "../../utils/diagram-formulas";
import { amountText, signedAmountText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { SignedBars } from "./SignedBars";

const PRICE_STEP = 0.1;
/** Cours proposés : jusqu'à 30 % de part et d'autre du prix moyen d'achat. */
const PRICE_RANGE_RATIO = 0.3;

/** F-EDU-08 : la part vendue devient un gain réalisé, le reste reste latent. */
export function PositionPnlDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const quantity = values.quantity ?? 0;
  const averagePrice = values.averagePrice ?? 0;
  const currentPrice = values.currentPrice ?? 0;
  const soldQuantity = values.soldQuantity ?? 0;
  const pnl = positionPnl(quantity, averagePrice, currentPrice, soldQuantity);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Cours actuel"
            value={currentPrice}
            min={Math.round(averagePrice * (1 - PRICE_RANGE_RATIO))}
            max={Math.round(averagePrice * (1 + PRICE_RANGE_RATIO))}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("currentPrice", value);
            }}
            valueText={amountText(currentPrice, currency)}
            description={`${formatNumber(String(quantity), 0)} actions au prix moyen de ${amountText(averagePrice, currency)}.`}
          />
          <RangeField
            label="Quantité vendue au cours actuel"
            value={soldQuantity}
            min={0}
            max={quantity}
            step={1}
            onChange={(value) => {
              setValue("soldQuantity", value);
            }}
            valueText={`${formatNumber(String(soldQuantity), 0)} actions`}
          />
        </>
      }
      figure={
        <SignedBars
          label="Gain réalisé et gain latent"
          bars={[
            {
              key: "realise",
              label: "Réalisé (vendu)",
              value: pnl.realized,
              valueText: signedAmountText(pnl.realized, currency),
            },
            {
              key: "latent",
              label: "Latent (gardé)",
              value: pnl.unrealized,
              valueText: signedAmountText(pnl.unrealized, currency),
            },
          ]}
        />
      }
      results={[
        {
          label: "Gain réalisé",
          value: signedAmountText(pnl.realized, currency),
          tone: toneOf(pnl.realized),
        },
        {
          label: "Gain latent",
          value: signedAmountText(pnl.unrealized, currency),
          tone: toneOf(pnl.unrealized),
        },
        { label: "Actions encore détenues", value: formatNumber(String(pnl.remaining), 0) },
      ]}
    />
  );
}
