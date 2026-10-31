import { useId } from "react";

import { classNames } from "@/shared/lib/class-names";

import type { SelectOption } from "./SelectField";

interface FilterSelectProps {
  /** Nom de la liste pour les lecteurs d'écran ; la première option le dit à l'écran. */
  label: string;
  value: string;
  options: SelectOption[];
  /** La première option (valeur vide) est « tout » : la liste est alors au repos. */
  onChange: (value: string) => void;
}

/**
 * Liste déroulante compacte d'une barre de filtres (refonte 2, ADR-022 D10), à la forme des
 * pilules : sa première option dit ce qu'elle filtre (« Toutes les places »). Native : clavier et
 * mobile sans effort. Mise en avant quand un choix est fait.
 */
export function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  const id = useId();
  return (
    <span className="inline-flex min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={classNames(
          "min-h-10 w-44 min-w-0 truncate rounded-full border bg-surface-1 pr-8 pl-4 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          value === "" ? "border-border" : "border-text font-medium",
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
