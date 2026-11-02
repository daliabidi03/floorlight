import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { optionPayoff } from "../../utils/diagram-formulas";
import { toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { PayoffChart } from "./PayoffChart";

type OptionKind = "CALL" | "PUT";

const KIND_OPTIONS: { value: OptionKind; label: string; accessibleName: string }[] = [
  { value: "CALL", label: "Call", accessibleName: "Call (droit d'acheter)" },
  { value: "PUT", label: "Put", accessibleName: "Put (droit de vendre)" },
];
/** Prix du sous-jacent proposés : de 60 % à 140 % du prix d'exercice. */
const SPOT_RANGE = { low: 0.6, high: 1.4 };
const PRICE_STEP = 0.5;
const MAX_PREMIUM = 15;

/** F-EDU-19 : le gain d'un call ou d'un put acheté, à l'échéance. */
export function OptionPayoffDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, variant, setVariant, reset, isChanged } = useDiagramValues<OptionKind>(
    diagram.parameters,
    diagram.variant === "PUT" ? "PUT" : "CALL",
  );
  const kind: OptionKind = variant ?? "CALL";
  const strike = values.strike ?? 0;
  const premium = values.premium ?? 0;
  const spot = values.spot ?? strike;
  const result = optionPayoff(kind, strike, premium, spot);
  const number = (value: number) => formatNumber(String(value), 2);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <SegmentedControl
            label="Option achetée"
            value={kind}
            options={KIND_OPTIONS}
            onChange={setVariant}
          />
          <RangeField
            label="Prix du sous-jacent à l'échéance"
            value={spot}
            min={strike * SPOT_RANGE.low}
            max={strike * SPOT_RANGE.high}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("spot", value);
            }}
            valueText={number(spot)}
            description={`Prix d'exercice ${number(strike)}.`}
          />
          <RangeField
            label="Prime payée"
            value={premium}
            min={PRICE_STEP}
            max={MAX_PREMIUM}
            step={PRICE_STEP}
            onChange={(value) => {
              setValue("premium", value);
            }}
            valueText={number(premium)}
          />
        </>
      }
      figure={
        <PayoffChart
          label={`Gain d'un ${kind === "CALL" ? "call" : "put"} acheté selon le prix à l'échéance`}
          payoffAt={(price) => optionPayoff(kind, strike, premium, price).payoff}
          spotMin={strike * SPOT_RANGE.low}
          spotMax={strike * SPOT_RANGE.high}
          spot={spot}
        />
      }
      results={[
        { label: "Valeur de l'option à l'échéance", value: number(result.value) },
        {
          label: "Gain ou perte par action",
          value: `${result.payoff > 0 ? "+" : ""}${number(result.payoff)}`,
          tone: toneOf(result.payoff),
        },
        { label: "Point mort", value: number(result.breakEven) },
        { label: "Perte maximale (la prime)", value: number(premium) },
      ]}
    />
  );
}
