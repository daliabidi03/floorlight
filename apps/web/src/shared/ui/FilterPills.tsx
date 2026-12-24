import { ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";
import { countedName } from "@/shared/lib/counted-name";

import { FilterCount } from "./FilterCount";

export interface FilterPillOption<T extends string> {
  value: T;
  label: string;
  /** Nombre de résultats que donnerait cette option ; nul tant qu'il n'est pas connu. */
  count: number | null;
  /** Icône décorative devant le libellé (le libellé dit déjà tout). */
  icon?: ReactNode;
}

interface FilterPillsProps<T extends string> {
  /** Nom du groupe pour les lecteurs d'écran. */
  label: string;
  value: T | null;
  options: FilterPillOption<T>[];
  /** Pilule « tout » en tête (aucun filtre) ; sans elle, un second clic retire le filtre. */
  allOption?: { label: string; count: number | null };
  onChange: (value: T | null) => void;
  /** Ligne : une seule rangée qui défile sur le côté, pour une barre de hauteur fixe. */
  layout?: "wrap" | "line";
  /** Faux quand le nombre de résultats n'a pas de sens : aucune place n'est réservée à un compte. */
  hasCounts?: boolean;
  /** Resserre les libellés sur grand écran en conservant la hauteur des contrôles. */
  isCompact?: boolean;
}

const LAYOUT_CLASSES = {
  wrap: "flex-wrap",
  line: "flex-nowrap overflow-x-auto [scrollbar-width:none] xl:gap-1 xl:[&>button]:px-2.5",
} as const;

/** Valeur de la pilule « tout » : jamais une valeur d'option (en majuscules). */
const ALL = "*";

/**
 * Choix d'une valeur de filtre en pilules (refonte 2, ADR-022 D10) : chaque pilule dit combien
 * de résultats elle donnerait. Radix gère le clavier (Tab entre dans le groupe, les flèches
 * passent d'une pilule à l'autre) ; sur un écran étroit, les pilules passent à la ligne.
 */
export function FilterPills<T extends string>({
  label,
  value,
  options,
  allOption,
  onChange,
  layout = "wrap",
  hasCounts = true,
  isCompact = false,
}: FilterPillsProps<T>) {
  const current = value ?? (allOption === undefined ? "" : ALL);
  const pills: { value: string; label: string; count: number | null; icon?: ReactNode }[] = [
    ...(allOption === undefined ? [] : [{ value: ALL, ...allOption }]),
    ...options,
  ];
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={current}
      onValueChange={(next) => {
        const chosen = options.find((option) => option.value === next);
        if (chosen !== undefined) {
          onChange(chosen.value);
        } else if (next === ALL || (next === "" && allOption === undefined)) {
          onChange(null);
        }
      }}
      className={`flex min-w-0 gap-1.5 ${LAYOUT_CLASSES[layout]}`}
    >
      {pills.map((pill) => (
        <ToggleGroup.Item
          key={pill.value}
          value={pill.value}
          aria-label={countedName(pill.label, pill.count)}
          className={classNames(
            "inline-flex min-h-(--control-sm) shrink-0 items-center gap-2 rounded-field border border-border px-3 text-sm whitespace-nowrap text-text-muted transition-colors duration-[var(--duration-fast)] hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=on]:border-accent data-[state=on]:bg-accent data-[state=on]:text-accent-contrast motion-reduce:transition-none",
            isCompact && "xl:gap-1 xl:px-1.5 xl:text-xs",
          )}
        >
          {pill.icon}
          {pill.label}
          {hasCounts && <FilterCount count={pill.count} />}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
