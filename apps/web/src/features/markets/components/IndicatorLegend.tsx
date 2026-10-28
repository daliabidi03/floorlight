import { X } from "lucide-react";

import { InfoBubble } from "@/shared/ui/InfoBubble";

import { indicatorChoice, INDICATOR_EXPLANATIONS } from "../utils/indicator-catalogue";
import {
  type ChartIndicator,
  formatIndicatorValue,
  latestValue,
  rsiReading,
} from "../utils/indicator-data";

interface IndicatorLegendProps {
  indicators: ChartIndicator[];
  tickSize: string;
  onRemove: (spec: string) => void;
}

/** Légende des indicateurs affichés : dernière valeur, lecture du RSI, bulle et bouton « retirer ». */
export function IndicatorLegend({ indicators, tickSize, onRemove }: IndicatorLegendProps) {
  if (indicators.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Indicateurs affichés" className="flex flex-wrap gap-2">
      {indicators.map((indicator) => {
        const label = indicatorChoice(indicator.spec)?.label ?? indicator.spec;
        const value = latestValue(indicator);
        const explanation = INDICATOR_EXPLANATIONS[indicator.kind];
        return (
          <li
            key={indicator.spec}
            className="flex items-center gap-1 rounded-field border border-border bg-surface-2 py-0.5 pr-1 pl-3 text-sm"
          >
            <span className="text-text">{label}</span>
            {value !== null && (
              <span className="font-numeric text-text-muted">
                {formatIndicatorValue(indicator.kind, value, tickSize)}
                {indicator.kind === "RSI" && ` (${rsiReading(value)})`}
              </span>
            )}
            <InfoBubble
              term={explanation.term}
              definition={explanation.definition}
              example={explanation.example}
            />
            <button
              type="button"
              aria-label={`Retirer ${label}`}
              onClick={() => {
                onRemove(indicator.spec);
              }}
              className="inline-flex size-10 items-center justify-center rounded-full text-text-muted hover:text-text"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
