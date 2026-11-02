import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { type OptionStrategy, strategyPayoff } from "../../utils/diagram-formulas";
import { toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { PayoffChart } from "./PayoffChart";

const STRATEGIES: { value: OptionStrategy; label: string; description: string }[] = [
  {
    value: "COVERED_CALL",
    label: "Call couvert",
    description: "Action détenue, call vendu au prix d'exercice haut.",
  },
  {
    value: "STRADDLE",
    label: "Straddle",
    description: "Call et put achetés au prix d'exercice bas.",
  },
  {
    value: "BULL_CALL_SPREAD",
    label: "Spread haussier",
    description: "Call bas acheté, call haut vendu.",
  },
];
/** Prix du sous-jacent proposés : de 60 % à 140 % du prix de l'action. */
const SPOT_RANGE = { low: 0.6, high: 1.4 };
const PRICE_STEP = 0.5;

/** F-EDU-20 : le gain à l'échéance d'un call couvert, d'un straddle ou d'un spread haussier. */
export function StrategyPayoffDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const initial =
    STRATEGIES.find((strategy) => strategy.value === diagram.variant)?.value ?? "COVERED_CALL";
  const { values, setValue, variant, setVariant, reset, isChanged } =
    useDiagramValues<OptionStrategy>(diagram.parameters, initial);
  const strategy = variant ?? initial;
  const legs = {
    stockPrice: values.stockPrice ?? 0,
    lowStrike: values.lowStrike ?? 0,
    highStrike: values.highStrike ?? 0,
    lowCallPremium: values.lowCallPremium ?? 0,
    highCallPremium: values.highCallPremium ?? 0,
    putPremium: values.putPremium ?? 0,
  };
  const spot = values.spot ?? legs.stockPrice;
  const payoff = strategyPayoff(strategy, legs, spot);
  const spotMin = legs.stockPrice * SPOT_RANGE.low;
  const spotMax = legs.stockPrice * SPOT_RANGE.high;
  const number = (value: number) => formatNumber(String(value), 2);
  const chosen = STRATEGIES.find((item) => item.value === strategy);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <SegmentedControl
            label="Stratégie"
            value={strategy}
            options={STRATEGIES}
            onChange={setVariant}
          />
          <p className="text-sm text-text-muted">
            {chosen?.description} Prix d'exercice {number(legs.lowStrike)} et{" "}
            {number(legs.highStrike)}.
          </p>
          <RangeField
            label="Prix du sous-jacent à l'échéance"
            value={spot}
            min={spotMin}
            max={spotMax}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("spot", value);
            }}
            valueText={number(spot)}
          />
        </>
      }
      figure={
        <PayoffChart
          label={`Gain de la stratégie « ${chosen?.label ?? ""} » selon le prix à l'échéance`}
          payoffAt={(price) => strategyPayoff(strategy, legs, price)}
          spotMin={spotMin}
          spotMax={spotMax}
          spot={spot}
        />
      }
      results={[
        { label: "Stratégie", value: chosen?.label ?? "", isText: true },
        {
          label: "Gain ou perte par action",
          value: `${payoff > 0 ? "+" : ""}${number(payoff)}`,
          tone: toneOf(payoff),
        },
      ]}
    />
  );
}
