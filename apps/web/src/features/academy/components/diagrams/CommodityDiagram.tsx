import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { commodityExposure } from "../../utils/diagram-formulas";
import { amountText, percentText, signedAmountText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";
import { SignedBars } from "./SignedBars";

const MAX_CHANGE_PERCENT = 20;
const CHANGE_STEP = 0.5;
const MAX_CONTRACTS = 10;

/** F-EDU-04 : le gain sur une matière première est la variation du prix fois le nombre d'unités. */
export function CommodityDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const price = values.price ?? 0;
  const units = values.unitsPerContract ?? 0;
  const contracts = values.contracts ?? 1;
  const priceChange = values.priceChange ?? 0;
  const result = commodityExposure(price, units, contracts, priceChange);
  const changeText = `${priceChange > 0 ? "+" : ""}${percentText(priceChange)}`;
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <>
          <RangeField
            label="Variation du prix"
            value={priceChange}
            min={-MAX_CHANGE_PERCENT}
            max={MAX_CHANGE_PERCENT}
            step={CHANGE_STEP}
            onChange={(value) => {
              setValue("priceChange", value);
            }}
            valueText={changeText}
          />
          <RangeField
            label="Nombre de contrats"
            value={contracts}
            min={1}
            max={MAX_CONTRACTS}
            step={1}
            onChange={(value) => {
              setValue("contracts", value);
            }}
            valueText={`${String(contracts)} × ${formatNumber(String(units), 0)} unités`}
          />
        </>
      }
      figure={
        <SignedBars
          label="Gain ou perte sur l'exposition"
          bars={[
            {
              key: "gain",
              label: "Gain ou perte",
              value: result.gain,
              valueText: signedAmountText(result.gain, currency),
            },
          ]}
        />
      }
      results={[
        { label: "Exposition", value: amountText(result.exposure, currency, 0) },
        {
          label: "Nouveau prix par unité",
          value: amountText(price * (1 + priceChange / 100), currency),
        },
        {
          label: "Gain ou perte",
          value: signedAmountText(result.gain, currency),
          tone: toneOf(result.gain),
        },
      ]}
    />
  );
}
