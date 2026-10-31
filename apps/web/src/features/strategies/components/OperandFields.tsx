import { useState } from "react";

import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type { OperandKind, OperandSchema } from "@/shared/lib/api/generated/market-engine";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  constantUnit,
  hasPeriod,
  hasWidth,
  OPERAND_LABELS,
  operandOf,
  PERIOD_BOUNDS,
  WIDTH_CHOICES,
} from "../utils/strategy-rules";

interface OperandFieldsProps {
  /** « Indicateur » à gauche, « Comparé à » à droite. */
  label: string;
  operand: OperandSchema;
  onChange: (operand: OperandSchema) => void;
  /** Le côté gauche ne peut pas être un nombre fixe. */
  canBeConstant: boolean;
  /** L'opérande de gauche, qui donne l'unité d'un nombre fixe (5 % pour un momentum). */
  comparedTo: OperandKind;
}

const PERCENT = 100;
const UNIT_HINTS = {
  percent: "En %, par exemple 5 pour +5 %.",
  points: "En points, de 0 à 100.",
  price: "Dans la devise de l'instrument.",
};

function displayedValue(value: number | null | undefined, isPercent: boolean): string {
  const shown = (value ?? 0) * (isPercent ? PERCENT : 1);
  return String(Number(shown.toPrecision(10))).replace(".", ",");
}

/** Un côté d'une condition : le cours, un indicateur et sa période (et sa largeur), ou un nombre. */
export function OperandFields({
  label,
  operand,
  onChange,
  canBeConstant,
  comparedTo,
}: OperandFieldsProps) {
  const unit = constantUnit(comparedTo);
  const isPercent = unit === "percent";
  // Le texte saisi reste tel quel (« 2, » en cours de frappe) ; le nombre suit quand il est lisible
  const [valueText, setValueText] = useState(displayedValue(operand.value, isPercent));
  const kinds = (Object.keys(OPERAND_LABELS) as OperandKind[]).filter(
    (kind) => canBeConstant || kind !== "CONSTANT",
  );
  const isValueReadable = /^-?\d+(\.\d+)?$/.test(normalizeDecimalInput(valueText));
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="sr-only">{label}</legend>
      <SelectField
        label={label}
        value={operand.kind}
        options={kinds.map((kind) => ({ value: kind, label: OPERAND_LABELS[kind] }))}
        onChange={(event) => {
          const next = operandOf(event.target.value as OperandKind);
          setValueText(displayedValue(next.value, isPercent));
          onChange(next);
        }}
      />
      {hasPeriod(operand.kind) && (
        <TextField
          label="Période (séances)"
          type="number"
          inputMode="numeric"
          min={PERIOD_BOUNDS.minimum}
          max={PERIOD_BOUNDS.maximum}
          step={1}
          value={operand.period ?? ""}
          onChange={(event) => {
            onChange({ ...operand, period: Math.trunc(Number(event.target.value)) });
          }}
        />
      )}
      {hasWidth(operand.kind) && (
        <SelectField
          label="Largeur (écarts-types)"
          value={String(operand.width ?? 2)}
          options={WIDTH_CHOICES.map((width) => ({
            value: String(width),
            label: String(width).replace(".", ","),
          }))}
          onChange={(event) => {
            onChange({ ...operand, width: Number(event.target.value) });
          }}
        />
      )}
      {operand.kind === "CONSTANT" && (
        <TextField
          label={isPercent ? "Valeur (%)" : "Valeur"}
          inputMode="decimal"
          hint={UNIT_HINTS[unit]}
          error={isValueReadable ? undefined : "Un nombre, en chiffres."}
          value={valueText}
          onChange={(event) => {
            setValueText(event.target.value);
            const parsed = Number(normalizeDecimalInput(event.target.value));
            if (/^-?\d+(\.\d+)?$/.test(normalizeDecimalInput(event.target.value))) {
              onChange({ ...operand, value: isPercent ? parsed / PERCENT : parsed });
            }
          }}
        />
      )}
    </fieldset>
  );
}
