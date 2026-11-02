import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { totalReturn } from "../../utils/diagram-formulas";
import { amountText, signedAmountText, signedRatioText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { SignedBars } from "./SignedBars";

const PRICE_STEP = 0.1;
const DIVIDEND_STEP = 0.05;

/** F-EDU-02 : le rendement total d'une action additionne la plus-value et le dividende. */
export function TotalReturnDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const buyPrice = values.buyPrice ?? 0;
  const sellPrice = values.sellPrice ?? 0;
  const dividend = values.dividend ?? 0;
  const quantity = values.quantity ?? 0;
  const result = totalReturn(buyPrice, sellPrice, dividend, quantity);
  const capitalGain = (sellPrice - buyPrice) * quantity;
  const dividends = dividend * quantity;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Prix de revente"
            value={sellPrice}
            min={Math.round(buyPrice * 0.5)}
            max={Math.round(buyPrice * 1.5)}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("sellPrice", value);
            }}
            valueText={amountText(sellPrice, currency)}
            description={`Achat à ${amountText(buyPrice, currency)} l'action.`}
          />
          <RangeField
            label="Dividende par action"
            value={dividend}
            min={0}
            max={Math.round(buyPrice * 0.1 * 100) / 100}
            step={DIVIDEND_STEP}
            onChange={(value) => {
              setValue("dividend", value);
            }}
            valueText={amountText(dividend, currency)}
          />
        </>
      }
      figure={
        <SignedBars
          label="Ce que rapportent les actions"
          bars={[
            {
              key: "plus-value",
              label: "Plus-value",
              value: capitalGain,
              valueText: signedAmountText(capitalGain, currency),
            },
            {
              key: "dividendes",
              label: "Dividendes",
              value: dividends,
              valueText: signedAmountText(dividends, currency),
            },
            {
              key: "total",
              label: "Gain total",
              value: result.gain,
              valueText: signedAmountText(result.gain, currency),
            },
          ]}
        />
      }
      results={[
        { label: "Montant investi", value: amountText(buyPrice * quantity, currency) },
        {
          label: "Gain total",
          value: signedAmountText(result.gain, currency),
          tone: toneOf(result.gain),
        },
        {
          label: "Rendement total (avant frais)",
          value: signedRatioText(result.returnRatio),
          tone: toneOf(result.returnRatio),
        },
      ]}
    />
  );
}
