import { ChevronDown, X } from "lucide-react";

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
    // Une ligne de la liste, sans cadre (ADR-104 D7) : toute la largeur de la colonne pour le texte
    <li className="flex flex-col gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text">
            {rank + 1}. {template.name}
          </p>
          {/* Deux lignes au plus dans la colonne : le principe entier est dans la bibliothèque */}
          <p title={template.description} className="line-clamp-2 text-xs text-text-muted">
            {template.description}
          </p>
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
      {/* Les réglages repliés : leurs valeurs se lisent d'un coup d'œil, on les ouvre pour changer */}
      {template.parameters.length > 0 && (
        <details className="group text-sm">
          <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">
              {template.parameters
                .map((parameter) => {
                  const value = choice.parameters[parameter.name] ?? parameter.default;
                  return `${parameter.label} : ${formatPlainNumber(value)}`;
                })
                .join(" · ")}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-accent-text">
              Régler
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </span>
          </summary>
          <div className="flex flex-col gap-3 pt-2">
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
          </div>
        </details>
      )}
    </li>
  );
}
