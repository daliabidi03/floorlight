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
  /**
   * Large : pleine largeur, pour un choix qui engage (acheter ou vendre). Compact : pleine largeur
   * en parts égales, dans une case étroite (sévérité du terminal de risque, EXT-216).
   */
  size?: "regular" | "large" | "compact";
}

const GROUP_CLASSES = {
  regular: "inline-flex max-w-full flex-wrap",
  large: "grid auto-cols-fr grid-flow-col",
  compact: "grid w-full auto-cols-fr grid-flow-col",
} as const;

// Choix large : l'accent, comme toute action ; le vert et le rouge des gains restent aux cours
const ITEM_CLASSES = {
  regular:
    "min-h-(--control-sm) min-w-(--control-sm) px-3 text-sm hover:text-text data-[state=on]:bg-surface-1 data-[state=on]:font-medium data-[state=on]:text-text",
  large:
    "min-h-12 px-4 text-base font-semibold hover:text-text data-[state=on]:bg-accent data-[state=on]:text-accent-contrast",
  compact:
    "min-h-(--control-sm) min-w-0 px-1.5 text-xs hover:text-text data-[state=on]:bg-surface-1 data-[state=on]:font-medium data-[state=on]:text-text",
} as const;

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
  size = "regular",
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
      className={`${GROUP_CLASSES[size]} rounded-field border border-border bg-surface-2 p-0.5`}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          aria-label={option.accessibleName}
          className={`${ITEM_CLASSES[size]} rounded-field whitespace-nowrap text-text-muted`}
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
