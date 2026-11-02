import { useId } from "react";

import { RangeField } from "@/shared/ui/RangeField";

interface MarketValueOverrideProps {
  /** « Choisir ma volatilité » */
  checkboxLabel: string;
  sliderLabel: string;
  /** Valeur choisie ; null : celle du marché. */
  value: number | null;
  /** Valeur du marché, point de départ du curseur quand on le prend en main. */
  marketValue: number;
  min: number;
  max: number;
  step: number;
  formatValue: (value: number) => string;
  onChange: (value: number | null) => void;
}

/**
 * Remplacer une donnée du marché par la sienne, pour voir son effet : une case à cocher, puis un
 * curseur qui part de la valeur du marché. Décocher revient à la donnée du marché.
 */
export function MarketValueOverride({
  checkboxLabel,
  sliderLabel,
  value,
  marketValue,
  min,
  max,
  step,
  formatValue,
  onChange,
}: MarketValueOverrideProps) {
  const checkboxId = useId();
  const startValue = Math.min(Math.max(Math.round(marketValue / step) * step, min), max);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          className="size-4 accent-[var(--accent)]"
          checked={value !== null}
          onChange={(event) => {
            onChange(event.target.checked ? startValue : null);
          }}
        />
        <label htmlFor={checkboxId} className="text-sm">
          {checkboxLabel}
        </label>
      </div>
      {value !== null && (
        <RangeField
          label={sliderLabel}
          value={value}
          min={min}
          max={max}
          step={step}
          valueText={formatValue(value)}
          onChange={onChange}
        />
      )}
    </div>
  );
}
