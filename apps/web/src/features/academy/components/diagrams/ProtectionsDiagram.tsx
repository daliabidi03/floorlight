import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { protectionLevels } from "../../utils/diagram-formulas";
import { amountText, percentText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { PriceLevels } from "./PriceLevels";

const PERCENT_STEP = 0.5;
const MAX_STOP_LOSS = 30;
const MAX_TAKE_PROFIT = 50;

/** F-EDU-10 : les seuils d'un stop-loss et d'un take-profit, et le rapport gain sur risque. */
export function ProtectionsDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const entryPrice = values.entryPrice ?? 0;
  const quantity = values.quantity ?? 0;
  const stopLoss = values.stopLoss ?? 0;
  const takeProfit = values.takeProfit ?? 0;
  const levels = protectionLevels(entryPrice, quantity, stopLoss, takeProfit);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Stop-loss sous le prix d'achat"
            value={stopLoss}
            min={PERCENT_STEP}
            max={MAX_STOP_LOSS}
            step={PERCENT_STEP}
            onChange={(value) => {
              setValue("stopLoss", value);
            }}
            valueText={`−${percentText(stopLoss)}`}
            description={`${formatNumber(String(quantity), 0)} actions achetées à ${amountText(entryPrice, currency)}.`}
          />
          <RangeField
            label="Take-profit au-dessus du prix d'achat"
            value={takeProfit}
            min={PERCENT_STEP}
            max={MAX_TAKE_PROFIT}
            step={PERCENT_STEP}
            onChange={(value) => {
              setValue("takeProfit", value);
            }}
            valueText={`+${percentText(takeProfit)}`}
          />
        </>
      }
      figure={
        <PriceLevels
          label="Seuils de la position"
          levels={[
            {
              key: "objectif",
              label: "Take-profit",
              price: levels.takePrice,
              priceText: amountText(levels.takePrice, currency),
              tone: "gain",
            },
            {
              key: "achat",
              label: "Prix d'achat",
              price: entryPrice,
              priceText: amountText(entryPrice, currency),
              tone: "neutral",
            },
            {
              key: "stop",
              label: "Stop-loss",
              price: levels.stopPrice,
              priceText: amountText(levels.stopPrice, currency),
              tone: "loss",
            },
          ]}
        />
      }
      results={[
        {
          label: "Perte limitée (hors écart brutal)",
          value: `−${amountText(levels.maxLoss, currency)}`,
          tone: "loss",
        },
        { label: "Gain visé", value: `+${amountText(levels.targetGain, currency)}`, tone: "gain" },
        {
          label: "Rapport gain sur risque",
          value: levels.rewardToRisk === null ? "—" : formatNumber(String(levels.rewardToRisk), 2),
        },
      ]}
    />
  );
}
