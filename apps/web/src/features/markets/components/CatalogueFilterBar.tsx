import type {
  CatalogueFacetsResponse,
  DayMove,
  FacetCountResponse,
  MarketResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { FilterChip } from "@/shared/ui/FilterChip";
import { FilterPills } from "@/shared/ui/FilterPills";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { FilterSelect } from "@/shared/ui/FilterSelect";
import type { SelectOption } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { TogglePill } from "@/shared/ui/TogglePill";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { activeFilters } from "../utils/catalogue-chips";
import { type CatalogueQuery, EMPTY_CATALOGUE_QUERY, isSector } from "../utils/catalogue-query";
import { ASSET_CLASS_LABELS, ASSET_CLASSES, SECTOR_LABELS } from "../utils/labels";

const ALL = "";
const DAY_MOVE_LABELS: Record<DayMove, string> = { UP: "En hausse", DOWN: "En baisse" };

function withCount(label: string, count: number | null): string {
  return count === null ? label : `${label} (${formatNumber(String(count), 0)})`;
}

function countOf(counts: FacetCountResponse[] | null, value: string): number | null {
  return counts === null ? null : (counts.find((item) => item.value === value)?.count ?? 0);
}

/**
 * Options d'une liste déroulante avec leur nombre d'instruments. La première dit ce que la liste
 * filtre (« Place : toutes ») ; le total est sur la pilule « Toutes ». Tant que les comptes ne
 * sont pas arrivés (`counts` nul), les options n'en portent pas ; la valeur choisie (venue de
 * l'adresse) a toujours son option, même sans instrument, pour que la liste la montre.
 */
function options(
  allLabel: string,
  counts: FacetCountResponse[] | null,
  labelOf: (value: string) => string,
  selected: string | null,
): SelectOption[] {
  const known = counts ?? [];
  const isSelectedListed = selected === null || known.some((item) => item.value === selected);
  return [
    { value: ALL, label: allLabel },
    ...known.map((item) => ({
      value: item.value,
      label: withCount(labelOf(item.value), item.count),
    })),
    ...(isSelectedListed
      ? []
      : [{ value: selected, label: withCount(labelOf(selected), counts === null ? null : 0) }]),
  ];
}

interface CatalogueFilterBarProps {
  query: CatalogueQuery;
  facets: CatalogueFacetsResponse | null;
  marketsByCode: Map<string, MarketResponse>;
  onChange: (query: CatalogueQuery) => void;
}

/**
 * Barre de filtres de l'écran Marchés (ADR-016 D9, refonte 2 ADR-022 D10), collante sur un écran
 * large : recherche intelligente, classes d'actifs en pilules, place, secteur, devise,
 * « ouvert maintenant » et sens de la variation du jour. Chaque option dit combien d'instruments
 * elle donnerait avec les autres filtres choisis ; les filtres se combinent, s'affichent en
 * pastilles qui se retirent d'un clic, et vivent dans l'adresse (un lien les partage).
 */
export function CatalogueFilterBar({
  query,
  facets,
  marketsByCode,
  onChange,
}: CatalogueFilterBarProps) {
  const assetClassCounts = facets?.assetClasses ?? null;
  const chips = activeFilters(query, marketsByCode);
  return (
    <div
      role="group"
      aria-label="Filtres des instruments"
      className="z-10 flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 md:sticky md:top-2"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <TextField
          label="Rechercher un instrument"
          type="search"
          value={query.text}
          onChange={(event) => {
            onChange({ ...query, text: event.target.value });
          }}
          placeholder="Symbole, nom, ISIN ou secteur : KO, Airbus, US1912161007…"
          maxLength={50}
          className="lg:w-64"
        />
        <FilterPills
          label="Classe d'actif"
          value={query.assetClass}
          allOption={{
            label: "Toutes",
            count:
              assetClassCounts === null
                ? null
                : assetClassCounts.reduce((sum, item) => sum + item.count, 0),
          }}
          options={ASSET_CLASSES.map((assetClass) => ({
            value: assetClass,
            label: ASSET_CLASS_LABELS[assetClass].plural,
            count: countOf(assetClassCounts, assetClass),
          }))}
          onChange={(assetClass) => {
            onChange({ ...query, assetClass });
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect
          label="Place de cotation"
          value={query.marketCode ?? ALL}
          options={options(
            "Place : toutes",
            facets?.markets ?? null,
            (value) => marketsByCode.get(value)?.name ?? value,
            query.marketCode,
          )}
          onChange={(value) => {
            onChange({ ...query, marketCode: value || null });
          }}
        />
        <FilterSelect
          label="Secteur"
          value={query.sector ?? ALL}
          options={options(
            "Secteur : tous",
            facets?.sectors ?? null,
            (value) => (isSector(value) ? SECTOR_LABELS[value] : value),
            query.sector,
          )}
          onChange={(value) => {
            onChange({ ...query, sector: isSector(value) ? value : null });
          }}
        />
        <FilterSelect
          label="Devise"
          value={query.currency ?? ALL}
          options={options(
            "Devise : toutes",
            facets?.currencies ?? null,
            (value) => value,
            query.currency,
          )}
          onChange={(value) => {
            onChange({ ...query, currency: value || null });
          }}
        />
        <TogglePill
          label="Ouvert maintenant"
          count={facets?.tradableNow ?? null}
          isPressed={query.isTradableNow}
          onChange={(isTradableNow) => {
            onChange({ ...query, isTradableNow });
          }}
        />
        <InfoBubble code="tradable-now" label="Bourse ouverte, instrument négociable" />
        <FilterPills
          label="Variation depuis la clôture de la veille"
          value={query.dayMove}
          options={(["UP", "DOWN"] as const).map((dayMove) => ({
            value: dayMove,
            label: DAY_MOVE_LABELS[dayMove],
            count: countOf(facets?.dayMoves ?? null, dayMove),
            icon: <TrendIcon trend={dayMove === "UP" ? "up" : "down"} />,
          }))}
          onChange={(dayMove) => {
            onChange({ ...query, dayMove });
          }}
        />
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <ul aria-label="Filtres actifs" className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <FilterChip
                key={chip.key}
                label={chip.label}
                onRemove={() => {
                  onChange(chip.without);
                }}
              />
            ))}
          </ul>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange(EMPTY_CATALOGUE_QUERY);
            }}
          >
            Tout effacer
          </Button>
        </div>
      )}
    </div>
  );
}
