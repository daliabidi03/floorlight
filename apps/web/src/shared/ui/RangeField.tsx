import { useId } from "react";

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** La valeur écrite pour les yeux et pour les lecteurs d'écran (« 20 % », « 300 actions »). */
  valueText: string;
  description?: string;
}

/**
 * Curseur (ADR-015, chapitres « L'ordre » et « Le risque ») : champ natif, utilisable au clavier
 * (flèches, Page précédente / suivante, Début / Fin), sa valeur écrite à côté et annoncée en mots.
 */
export function RangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  valueText,
  description,
}: RangeFieldProps) {
  const inputId = useId();
  const descriptionId = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
        </label>
        <output htmlFor={inputId} className="font-numeric text-sm text-text">
          {valueText}
        </output>
      </div>
      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        aria-describedby={description === undefined ? undefined : descriptionId}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
        className="h-10 w-full cursor-pointer accent-[var(--accent)]"
      />
      {description !== undefined && (
        <p id={descriptionId} className="text-xs text-text-muted">
          {description}
        </p>
      )}
    </div>
  );
}
