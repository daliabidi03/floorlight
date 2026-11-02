import { Button } from "./Button";
import { FilterChip } from "./FilterChip";

export interface ActiveFilter {
  key: string;
  label: string;
  onRemove: () => void;
}

interface ActiveFilterChipsProps {
  filters: ActiveFilter[];
  onClearAll: () => void;
  /** Nom de la liste pour les lecteurs d'écran. */
  label?: string;
}

/**
 * Les filtres actifs en pastilles, au-dessus de la liste qu'ils filtrent (refonte 2, ADR-022
 * D10) : une croix retire un filtre, « Tout effacer » les retire tous. Rien n'est affiché sans
 * filtre actif.
 */
export function ActiveFilterChips({
  filters,
  onClearAll,
  label = "Filtres actifs",
}: ActiveFilterChipsProps) {
  if (filters.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label={label} className="flex flex-wrap items-center gap-2">
        {filters.map((filter) => (
          <FilterChip key={filter.key} label={filter.label} onRemove={filter.onRemove} />
        ))}
      </ul>
      <Button variant="ghost" size="sm" onClick={onClearAll}>
        Tout effacer
      </Button>
    </div>
  );
}
