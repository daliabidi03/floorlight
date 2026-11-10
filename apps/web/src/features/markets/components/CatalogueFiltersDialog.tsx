import type {
  CatalogueFacetsResponse,
  MarketResponse,
} from "@/shared/lib/api/generated/market-engine";
import { FilterPills } from "@/shared/ui/FilterPills";
import { FiltersDialog } from "@/shared/ui/FiltersDialog";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { SelectField } from "@/shared/ui/SelectField";
import { TogglePill } from "@/shared/ui/TogglePill";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import {
  ALL_VALUES,
  DAY_MOVE_LABELS,
  PRICE_NATURE_LABELS,
  PRICE_NATURES,
  countOf,
  facetOptions,
} from "../utils/catalogue-filter-options";
import {
  advancedFilterCount,
  type CatalogueQuery,
  isSector,
  withoutAdvancedFilters,
} from "../utils/catalogue-query";
import { PriceNatureIcon } from "./PriceNatureIcon";
import { SECTOR_LABELS } from "../utils/labels";

/** Ce que veut dire chaque nature, en une ligne chacune (règle d'or 19). */
const NATURE_EXPLANATION =
  "Officielle : publiée par l'institution (BCT). Différée : cotation de Yahoo Finance, avec son heure. Calculée : prix d'une obligation sur une courbe de taux officielle. Simulée : aucune source gratuite et autorisée.";

interface CatalogueFiltersDialogProps {
  query: CatalogueQuery;
  facets: CatalogueFacetsResponse | null;
  marketsByCode: Map<string, MarketResponse>;
  /** Nombre d'instruments avec les filtres choisis (null tant qu'il n'est pas connu). */
  totalCount: number | null;
  onChange: (query: CatalogueQuery) => void;
}

/**
 * Les filtres avancés de l'écran Marchés dans une fenêtre (B3, ADR-022 D14) : place, secteur,
 * devise, « ouvert maintenant », sens de la variation du jour, nature de la valeur (EXT-60). Chaque option dit combien
 * d'instruments elle donnerait avec les autres filtres ; la liste suit derrière, et le bouton du
 * bas dit combien d'instruments on va voir.
 */
export function CatalogueFiltersDialog({
  query,
  facets,
  marketsByCode,
  totalCount,
  onChange,
}: CatalogueFiltersDialogProps) {
  return (
    <FiltersDialog
      title="Filtrer les instruments"
      description="Chaque choix dit combien d'instruments il donnerait avec les autres filtres ; la liste se met à jour derrière."
      activeCount={advancedFilterCount(query)}
      resultCount={totalCount}
      resultLabels={{ one: "instrument", other: "instruments" }}
      onClear={() => {
        onChange(withoutAdvancedFilters(query));
      }}
    >
      <SelectField
        label="Place de cotation"
        value={query.marketCode ?? ALL_VALUES}
        options={facetOptions(
          "Toutes les places",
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
        value={query.sector ?? ALL_VALUES}
        options={facetOptions(
          "Tous les secteurs",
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
        label="Devise de cotation"
        value={query.currency ?? ALL_VALUES}
        options={facetOptions(
          "Toutes les devises",
          facets?.currencies ?? null,
          (value) => value,
          query.currency,
        )}
        onChange={(event) => {
          onChange({ ...query, currency: event.target.value || null });
        }}
      />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-text">Disponibilité</p>
        <div className="flex items-center gap-2">
          <TogglePill
            label="Ouvert maintenant"
            count={facets?.tradableNow ?? null}
            isPressed={query.isTradableNow}
            onChange={(isTradableNow) => {
              onChange({ ...query, isTradableNow });
            }}
          />
          <InfoBubble code="tradable-now" label="Bourse ouverte, instrument négociable" />
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <p className="text-sm font-medium text-text">Variation du jour</p>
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
      <div className="flex flex-col gap-2 sm:col-span-2">
        <div className="flex items-center gap-1">
          <p className="text-sm font-medium text-text">Nature de la valeur</p>
          <InfoBubble code="data-mode" label="Nature de la valeur" context={NATURE_EXPLANATION} />
        </div>
        <FilterPills
          label="Nature de la valeur affichée"
          value={query.priceNature}
          options={PRICE_NATURES.map((priceNature) => ({
            value: priceNature,
            label: PRICE_NATURE_LABELS[priceNature],
            count: countOf(facets?.priceNatures ?? null, priceNature),
            icon: <PriceNatureIcon nature={priceNature} />,
          }))}
          onChange={(priceNature) => {
            onChange({ ...query, priceNature });
          }}
        />
      </div>
    </FiltersDialog>
  );
}
