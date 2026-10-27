import { ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Nom lu par les lecteurs d'écran, si le libellé visible est abrégé (« 1 j » → « 1 jour ») */
  accessibleName?: string;
}

interface SegmentedControlProps<T extends string> {
  /** Nom du groupe pour les lecteurs d'écran */
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
}

/**
 * Choix d'une option parmi quelques-unes (unité de temps, type de graphique). Radix gère le
 * clavier : Tab entre dans le groupe, les flèches passent d'une option à l'autre. Une option
 * reste toujours choisie : un second clic sur l'option active ne la désélectionne pas.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const chosen = options.find((option) => option.value === next);
        if (chosen !== undefined) {
          onChange(chosen.value);
        }
      }}
      className="inline-flex max-w-full flex-wrap rounded-field border border-border bg-surface-2 p-0.5"
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          aria-label={option.accessibleName}
          className="min-h-10 min-w-10 rounded-field px-3 text-sm whitespace-nowrap text-text-muted hover:text-text data-[state=on]:bg-surface-1 data-[state=on]:font-medium data-[state=on]:text-text"
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
