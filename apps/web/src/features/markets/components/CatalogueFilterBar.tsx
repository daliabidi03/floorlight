import { X } from "lucide-react";

import type {
  CatalogueFacetsResponse,
  FacetCountResponse,
  MarketResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { SelectField, type SelectOption } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  type CatalogueQuery,
  EMPTY_CATALOGUE_QUERY,
  hasFilters,
  isAssetClass,
  isSector,
} from "../utils/catalogue-query";
import { ASSET_CLASS_LABELS, ASSET_CLASSES, SECTOR_LABELS } from "../utils/labels";

const ALL = "";

function withCount(label: string, count: number | null): string {
  return count === null ? label : `${label} (${formatNumber(String(count), 0)})`;
}

/**
 * Options d'un filtre avec leur nombre d'instruments. Tant que les comptes ne sont pas arrivés
 * (`counts` nul), les options n'en portent pas ; la valeur choisie (venue de l'adresse) a toujours
 * son option, même sans instrument, pour que la liste déroulante la montre.
 */
function options(
  allLabel: string,
  counts: FacetCountResponse[] | null,
  labelOf: (value: string) => string,
  selected: string | null,
): SelectOption[] {
  const known = counts ?? [];
  const total = counts === null ? null : known.reduce((sum, item) => sum + item.count, 0);
  const isSelectedListed = selected === null || known.some((item) => item.value === selected);
  return [
    { value: ALL, label: withCount(allLabel, total) },
    ...known.map((item) => ({
      value: item.value,
      label: withCount(labelOf(item.value), item.count),
    })),
    ...(isSelectedListed
      ? []
      : [{ value: selected, label: withCount(labelOf(selected), counts === null ? null : 0) }]),
  ];
}

interface CatalogueFiltersProps {
  query: CatalogueQuery;
  facets: CatalogueFacetsResponse | null;
  marketsByCode: Map<string, MarketResponse>;
  onChange: (query: CatalogueQuery) => void;
}

/**
 * Filtres de la liste des instruments (ADR-016 D9) : texte, classe d'actif, place, secteur,
 * devise. Chaque option dit combien d'instruments du catalogue la portent ; les filtres se
 * combinent et sont appliqués par le serveur (le texte, 250 ms après la dernière touche).
 */
export function CatalogueFilters({
  query,
  facets,
  marketsByCode,
  onChange,
}: CatalogueFiltersProps) {
  // Dans l'ordre des classes de l'écran, pas du plus grand nombre
  const order: string[] = ASSET_CLASSES;
  const assetClasses =
    facets === null
      ? null
      : [...facets.assetClasses].sort(
          (first, second) => order.indexOf(first.value) - order.indexOf(second.value),
        );
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <TextField
          label="Rechercher un instrument"
          type="search"
          value={query.text}
          onChange={(event) => {
            onChange({ ...query, text: event.target.value });
          }}
          placeholder="Symbole ou nom : KO, Airbus, Barclays…"
          maxLength={50}
        />
        <SelectField
          label="Classe d'actif"
          glossaryCode="asset-class"
          value={query.assetClass ?? ALL}
          options={options(
            "Toutes",
            assetClasses,
            (value) => (isAssetClass(value) ? ASSET_CLASS_LABELS[value].plural : value),
            query.assetClass,
          )}
          onChange={(event) => {
            const value = event.target.value;
            onChange({ ...query, assetClass: isAssetClass(value) ? value : null });
          }}
        />
        <SelectField
          label="Place de cotation"
          glossaryCode="exchange"
          value={query.marketCode ?? ALL}
          options={options(
            "Toutes",
            facets?.markets ?? null,
            (value) => marketsByCode.get(value)?.name ?? value,
            query.marketCode,
          )}
          onChange={(event) => {
            onChange({ ...query, marketCode: event.target.value || null });
          }}
        />
        <SelectField
          label="Secteur"
          glossaryCode="sector"
          value={query.sector ?? ALL}
          options={options(
            "Tous",
            facets?.sectors ?? null,
            (value) => (isSector(value) ? SECTOR_LABELS[value] : value),
            query.sector,
          )}
          onChange={(event) => {
            const value = event.target.value;
            onChange({ ...query, sector: isSector(value) ? value : null });
          }}
        />
        <SelectField
          label="Devise"
          glossaryCode="quote-currency"
          value={query.currency ?? ALL}
          options={options("Toutes", facets?.currencies ?? null, (value) => value, query.currency)}
          onChange={(event) => {
            onChange({ ...query, currency: event.target.value || null });
          }}
        />
      </div>
      {hasFilters(query) && (
        <div>
          <Button
            variant="secondary"
            size="sm"
            icon={<X size={16} aria-hidden="true" />}
            onClick={() => {
              onChange(EMPTY_CATALOGUE_QUERY);
            }}
          >
            Tous les instruments
          </Button>
        </div>
      )}
    </div>
  );
}
