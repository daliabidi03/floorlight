import type {
  CatalogueFacetsResponse,
  MarketResponse,
} from "@/shared/lib/api/generated/market-engine";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { FilterPills } from "@/shared/ui/FilterPills";
import { TextField } from "@/shared/ui/TextField";

import { activeFilters } from "../utils/catalogue-chips";
import { countOf } from "../utils/catalogue-filter-options";
import { type CatalogueQuery, EMPTY_CATALOGUE_QUERY } from "../utils/catalogue-query";
import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import { CatalogueFiltersDialog } from "./CatalogueFiltersDialog";

interface CatalogueFilterBarProps {
  query: CatalogueQuery;
  facets: CatalogueFacetsResponse | null;
  marketsByCode: Map<string, MarketResponse>;
  /** Nombre d'instruments avec les filtres choisis (null tant qu'il n'est pas connu). */
  totalCount: number | null;
  onChange: (query: CatalogueQuery) => void;
}

/**
 * Barre de filtres de l'écran Marchés (ADR-016 D9, refonte 2 ADR-022 D10, B3 ADR-022 D14),
 * une seule ligne, collante sur un écran large : la recherche intelligente, le bouton « Filtres »
 * qui ouvre les autres (place, secteur, devise, ouvert maintenant, variation du jour) en disant
 * combien sont choisis, et les classes d'actifs en pilules. Les filtres actifs sont des pastilles
 * sous la barre ; tout vit dans l'adresse (un lien les partage).
 */
export function CatalogueFilterBar({
  query,
  facets,
  marketsByCode,
  totalCount,
  onChange,
}: CatalogueFilterBarProps) {
  const assetClassCounts = facets?.assetClasses ?? null;
  const chips = activeFilters(query, marketsByCode);
  return (
    <>
      <div
        role="group"
        aria-label="Filtres des instruments"
        className="glass-bar z-20 flex flex-col gap-2 rounded-card border border-border p-2 xl:sticky xl:top-2 xl:flex-row xl:items-center"
      >
        <div className="flex min-w-0 items-center gap-2 xl:w-[19rem] xl:shrink-0">
          <TextField
            label="Rechercher un instrument"
            isLabelHidden
            type="search"
            value={query.text}
            onChange={(event) => {
              onChange({ ...query, text: event.target.value });
            }}
            placeholder="Symbole, nom, ISIN…"
            maxLength={50}
            className="min-w-0 flex-1"
          />
          <CatalogueFiltersDialog
            query={query}
            facets={facets}
            marketsByCode={marketsByCode}
            totalCount={totalCount}
            onChange={onChange}
          />
        </div>
        <FilterPills
          label="Classe d'actif"
          layout="line"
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
      <ActiveFilterChips
        filters={chips.map((chip) => ({
          key: chip.key,
          label: chip.label,
          onRemove: () => {
            onChange(chip.without);
          },
        }))}
        onClearAll={() => {
          onChange(EMPTY_CATALOGUE_QUERY);
        }}
      />
    </>
  );
}
