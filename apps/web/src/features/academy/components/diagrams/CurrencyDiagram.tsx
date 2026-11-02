import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { currencyValue } from "../../utils/diagram-formulas";
import { amountText, percentText, signedAmountText, toneOf } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

const MAX_CHANGE_PERCENT = 10;
const CHANGE_STEP = 0.1;
const RATE_DIGITS = 4;

/** F-EDU-05 : la valeur en devise locale d'un montant étranger suit le taux de change. */
export function CurrencyDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const pair = diagram.variant ?? "";
  const [base = "", quote = ""] = pair.split("/");
  const amount = values.amount ?? 0;
  const rate = values.rate ?? 0;
  const rateChange = values.rateChange ?? 0;
  const result = currencyValue(amount, rate, rateChange);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <RangeField
          label={`Variation de ${pair}`}
          value={rateChange}
          min={-MAX_CHANGE_PERCENT}
          max={MAX_CHANGE_PERCENT}
          step={CHANGE_STEP}
          onChange={(value) => {
            setValue("rateChange", value);
          }}
          valueText={`${rateChange > 0 ? "+" : ""}${percentText(rateChange)}`}
          description={`${amountText(amount, base, 0)} achetés quand ${pair} valait ${formatNumber(String(rate), RATE_DIGITS)}.`}
        />
      }
      figure={
        <HorizontalBars
          label={`Valeur en ${quote}`}
          bars={[
            {
              key: "avant",
              label: "Valeur à l'achat",
              value: result.before,
              valueText: amountText(result.before, quote),
            },
            {
              key: "apres",
              label: "Valeur aujourd'hui",
              value: result.after,
              valueText: amountText(result.after, quote),
            },
          ]}
        />
      }
      results={[
        { label: `Nouveau taux ${pair}`, value: formatNumber(String(result.newRate), RATE_DIGITS) },
        { label: `Valeur aujourd'hui en ${quote}`, value: amountText(result.after, quote) },
        {
          label: "Gain ou perte de change",
          value: signedAmountText(result.gain, quote),
          tone: toneOf(result.gain),
        },
      ]}
    />
  );
}
