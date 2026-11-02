import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { tradingCosts } from "../../utils/diagram-formulas";
import { amountText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

const MAX_TRADES = 100;
const MAX_FEE_BPS = 100;
const FEE_STEP = 5;
const BASIS_POINTS = 10_000;

/** F-EDU-12 : le coût d'un ordre, puis d'une année d'ordres. */
export function TradingCostsDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const amount = values.amount ?? 0;
  const feeBps = values.feeBps ?? 0;
  const spreadBps = values.spreadBps ?? 0;
  const tradesPerYear = values.tradesPerYear ?? 0;
  const costs = tradingCosts(amount, feeBps, spreadBps, tradesPerYear);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Ordres par an"
            value={tradesPerYear}
            min={1}
            max={MAX_TRADES}
            step={1}
            onChange={(value) => {
              setValue("tradesPerYear", value);
            }}
            valueText={`${formatNumber(String(tradesPerYear), 0)} ordres`}
            description={`Ordres de ${amountText(amount, currency, 0)}, fourchette de ${formatRate(String(spreadBps / BASIS_POINTS), 2)}.`}
          />
          <RangeField
            label="Frais du courtier"
            value={feeBps}
            min={0}
            max={MAX_FEE_BPS}
            step={FEE_STEP}
            onChange={(value) => {
              setValue("feeBps", value);
            }}
            valueText={formatRate(String(feeBps / BASIS_POINTS), 2)}
          />
        </>
      }
      figure={
        <HorizontalBars
          label="Coût d'un ordre"
          bars={[
            {
              key: "frais",
              label: "Frais",
              value: (amount * feeBps) / BASIS_POINTS,
              valueText: amountText((amount * feeBps) / BASIS_POINTS, currency),
            },
            {
              key: "fourchette",
              label: "Demi-fourchette",
              value: (amount * spreadBps) / 2 / BASIS_POINTS,
              valueText: amountText((amount * spreadBps) / 2 / BASIS_POINTS, currency),
            },
          ]}
        />
      }
      results={[
        { label: "Coût d'un ordre", value: amountText(costs.perOrder, currency), tone: "loss" },
        { label: "Coût sur un an", value: amountText(costs.perYear, currency), tone: "loss" },
        { label: "Part du montant investi", value: formatRate(String(costs.yearlyRatio), 1) },
      ]}
    />
  );
}
