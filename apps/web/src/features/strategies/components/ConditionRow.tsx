import { X } from "lucide-react";

import type { Comparison, ConditionSchema } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { SelectField } from "@/shared/ui/SelectField";

import { COMPARISON_LABELS } from "../utils/strategy-rules";
import { OperandFields } from "./OperandFields";

interface ConditionRowProps {
  /** « Condition 1 » : nomme le groupe pour les lecteurs d'écran. */
  label: string;
  condition: ConditionSchema;
  onChange: (condition: ConditionSchema) => void;
  onRemove: () => void;
  canRemove: boolean;
}

/** Une condition : un indicateur, une comparaison, un indicateur ou un nombre. */
export function ConditionRow({
  label,
  condition,
  onChange,
  onRemove,
  canRemove,
}: ConditionRowProps) {
  return (
    <li>
      <fieldset className="grid grid-cols-1 items-start gap-3 rounded-card border border-border p-3 md:grid-cols-[1fr_auto_1fr_auto]">
        <legend className="px-1 text-xs text-text-muted">{label}</legend>
        <OperandFields
          label="Indicateur"
          operand={condition.left}
          canBeConstant={false}
          comparedTo={condition.left.kind}
          onChange={(left) => {
            onChange({ ...condition, left });
          }}
        />
        <SelectField
          label="Comparaison"
          value={condition.comparison}
          options={(Object.keys(COMPARISON_LABELS) as Comparison[]).map((comparison) => ({
            value: comparison,
            label: COMPARISON_LABELS[comparison],
          }))}
          onChange={(event) => {
            onChange({ ...condition, comparison: event.target.value as Comparison });
          }}
        />
        <OperandFields
          label="Comparé à"
          operand={condition.right}
          canBeConstant
          comparedTo={condition.left.kind}
          onChange={(right) => {
            onChange({ ...condition, right });
          }}
        />
        {canRemove && (
          <Button
            variant="ghost"
            size="sm"
            className="md:mt-6"
            icon={<X size={16} aria-hidden="true" />}
            aria-label={`Retirer ${label.toLowerCase()}`}
            onClick={onRemove}
          />
        )}
      </fieldset>
    </li>
  );
}
