import type {
  DayMove,
  FacetCountResponse,
  PriceNature,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";
import type { SelectOption } from "@/shared/ui/SelectField";

/** La valeur vide d'une liste déroulante : aucun filtre. */
export const ALL_VALUES = "";

export const DAY_MOVE_LABELS: Record<DayMove, string> = { UP: "En hausse", DOWN: "En baisse" };

/** Les quatre natures d'une valeur (règle d'or 19, ADR-034), dans l'ordre du plus sûr au simulé. */
export const PRICE_NATURES: PriceNature[] = ["OFFICIAL", "DELAYED", "COMPUTED", "SIMULATED"];
export const PRICE_NATURE_LABELS: Record<PriceNature, string> = {
  OFFICIAL: "Officielle",
  DELAYED: "Différée",
  COMPUTED: "Calculée",
  SIMULATED: "Simulée",
};

export function withCount(label: string, count: number | null): string {
  return count === null ? label : `${label} (${formatNumber(String(count), 0)})`;
}

export function countOf(counts: FacetCountResponse[] | null, value: string): number | null {
  return counts === null ? null : (counts.find((item) => item.value === value)?.count ?? 0);
}

/**
 * Options d'une liste déroulante avec leur nombre d'instruments (ADR-022 D10). La première dit
 * ce que la liste filtre (« Toutes les places ») ; tant que les comptes ne sont pas arrivés
 * (`counts` nul), les options n'en portent pas ; la valeur choisie (venue de l'adresse) a toujours
 * son option, même sans instrument, pour que la liste la montre.
 */
export function facetOptions(
  allLabel: string,
  counts: FacetCountResponse[] | null,
  labelOf: (value: string) => string,
  selected: string | null,
): SelectOption[] {
  const known = counts ?? [];
  const isSelectedListed = selected === null || known.some((item) => item.value === selected);
  return [
    { value: ALL_VALUES, label: allLabel },
    ...known.map((item) => ({
      value: item.value,
      label: withCount(labelOf(item.value), item.count),
    })),
    ...(isSelectedListed
      ? []
      : [{ value: selected, label: withCount(labelOf(selected), counts === null ? null : 0) }]),
  ];
}
