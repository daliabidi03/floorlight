import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { netReturnAfterCosts } from "../../utils/diagram-formulas";
import { percentText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { SignedBars } from "./SignedBars";

const MAX_TRADES = 200;
const TRADES_STEP = 5;
const COST_RANGE = { min: 5, max: 100, step: 5 };
const BASIS_POINTS_PER_PERCENT = 100;

function signedPercent(percent: number): string {
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${percentText(Math.abs(percent))}`;
}

/** F-EDU-18 : les coûts d'une stratégie qui s'agite mangent son rendement. */
export function CostDragDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const grossReturn = values.grossAnnualReturn ?? 0;
  const tradesPerYear = values.tradesPerYear ?? 0;
  const costPerTradeBps = values.costPerTradeBps ?? 0;
  const result = netReturnAfterCosts(grossReturn, tradesPerYear, costPerTradeBps);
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
            min={0}
            max={MAX_TRADES}
            step={TRADES_STEP}
            onChange={(value) => {
              setValue("tradesPerYear", value);
            }}
            valueText={`${formatNumber(String(tradesPerYear), 0)} ordres`}
            description={`Rendement de ${percentText(grossReturn)} par an avant coûts.`}
          />
          <RangeField
            label="Coût d'un ordre"
            value={costPerTradeBps}
            {...COST_RANGE}
            onChange={(value) => {
              setValue("costPerTradeBps", value);
            }}
            valueText={percentText(costPerTradeBps / BASIS_POINTS_PER_PERCENT, 2)}
          />
        </>
      }
      figure={
        <SignedBars
          label="Du rendement brut au rendement net"
          bars={[
            {
              key: "brut",
              label: "Avant coûts",
              value: grossReturn,
              valueText: signedPercent(grossReturn),
            },
            {
              key: "couts",
              label: "Coûts",
              value: -result.costPercent,
              valueText: signedPercent(-result.costPercent),
            },
            {
              key: "net",
              label: "Après coûts",
              value: result.netPercent,
              valueText: signedPercent(result.netPercent),
            },
          ]}
        />
      }
      results={[
        { label: "Coûts par an", value: signedPercent(-result.costPercent), tone: "loss" },
        {
          label: "Rendement après coûts (approché)",
          value: signedPercent(result.netPercent),
          tone: toneOf(result.netPercent),
        },
      ]}
    />
  );
}
