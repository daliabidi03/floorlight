import { X } from "lucide-react";

import { formatPlainNumber } from "@/shared/i18n/format";
import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { RangeField } from "@/shared/ui/RangeField";

import type { LibraryChoice } from "../utils/backtest-form";

interface ChosenStrategyProps {
  /** Rang dans la comparaison : la même couleur et les mêmes tirets que sa courbe. */
  rank: number;
  template: StrategyTemplateResponse;
  choice: LibraryChoice;
  onChange: (parameters: Record<string, number>) => void;
  onRemove: () => void;
  canRemove: boolean;
}

/** Une stratégie de la bibliothèque : son principe en une phrase et ses paramètres, chacun avec ses
 * bornes. */
export function ChosenStrategy({
  rank,
  template,
  choice,
  onChange,
  onRemove,
  canRemove,
}: ChosenStrategyProps) {
  return (
    <li className="flex flex-col gap-3 rounded-card border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-text">
            {rank + 1}. {template.name}
          </p>
          <p className="text-sm text-text-muted">{template.description}</p>
        </div>
        {canRemove && (
          <Button
            variant="ghost"
            size="sm"
            icon={<X size={16} aria-hidden="true" />}
            aria-label={`Retirer ${template.name}`}
            onClick={onRemove}
          />
        )}
      </div>
      {template.parameters.map((parameter) => {
        const value = choice.parameters[parameter.name] ?? parameter.default;
        return (
          <RangeField
            key={parameter.name}
            label={parameter.label}
            value={value}
            min={parameter.minimum}
            max={parameter.maximum}
            step={parameter.step}
            valueText={`${formatPlainNumber(value)} ${parameter.unit}`}
            onChange={(next) => {
              onChange({ ...choice.parameters, [parameter.name]: next });
            }}
          />
        );
      })}
    </li>
  );
}
