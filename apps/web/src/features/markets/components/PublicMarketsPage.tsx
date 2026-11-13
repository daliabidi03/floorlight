import { Search } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatPlainNumber } from "@/shared/i18n/format";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { Pagination } from "@/shared/ui/Pagination";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceLink } from "@/shared/ui/SourceLink";
import { TogglePill } from "@/shared/ui/TogglePill";

import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { PUBLIC_PAGE_SIZE, usePublicCatalogue } from "../hooks/usePublicCatalogue";
import { usePublicPlaces } from "../hooks/usePublicPlaces";
import { activeFilters } from "../utils/catalogue-chips";
import {
  type CatalogueQuery,
  catalogueQueryOf,
  EMPTY_CATALOGUE_QUERY,
  searchParamsOf,
} from "../utils/catalogue-query";
import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import { PublicInstrumentTable } from "./PublicInstrumentTable";
import { PageHeader } from "@/shared/ui/PageHeader";

/** La frappe est envoyée au serveur une fois terminée. */
const SEARCH_DELAY_MS = 300;
const PAGE_PARAMETER = "page";
const SKELETON_ROWS = 8;

function pageOf(params: URLSearchParams): number {
  const page = Number(params.get(PAGE_PARAMETER) ?? "1");
  return Number.isInteger(page) && page >= 1 ? page - 1 : 0;
}

/**
 * Les marchés pour un visiteur (ADR-029 D1, D2) : tout le catalogue, sa recherche et ses classes,
 * chaque instrument menant à sa fiche publique. Les cours simulés et calculés sont affichés ; ceux
 * d'un fournisseur tiers sont réservés aux inscrits, et la raison est dite une fois, en tête.
 */
export function PublicMarketsPage() {
  const [params, setParams] = useSearchParams();
  const query = catalogueQueryOf(params);
  const page = pageOf(params);
  // L'adresse suit chaque frappe ; la demande au serveur attend la fin de la frappe
  const sentText = useDebouncedValue(query.text, SEARCH_DELAY_MS);
  const { catalogue, error, retry } = usePublicCatalogue({ ...query, text: sentText }, page);
  const { places, isLoading: isLoadingPlaces } = usePublicPlaces();
  const placesByCode = new Map(places.map((place) => [place.code, place]));

  function show(next: CatalogueQuery, nextPage = 0) {
    const search = searchParamsOf({ ...next, dayMove: null });
    if (nextPage > 0) {
      search.set(PAGE_PARAMETER, String(nextPage + 1));
    }
    setParams(search, { replace: true });
  }

  // Les filtres arrivés avec l'adresse (liens du pied de page, de la planète) restent visibles et
  // se retirent un à un ; la recherche a déjà son champ (EXT-97)
  const filters = activeFilters(query, placesByCode).filter((filter) => filter.key !== "text");

  const classCounts = new Map(
    (catalogue?.facets.assetClasses ?? []).map((facet) => [facet.value, facet.count]),
  );

  return (
    <div className="public-frame flex flex-col gap-8 py-12 md:py-16">
      <PageHeader
        title="Les marchés"
        description={
          <>
            Actions, obligations, matières premières, devises et indices de toutes les places.
            Ouvrez une fiche pour comprendre un instrument.{" "}
            <SourceLink href={methodHref("catalogue")} sourceName={methodSourceName("catalogue")} />
          </>
        }
        actions={
          <>
            <ButtonLink to="/markets/places" variant="ghost">
              Places du monde
            </ButtonLink>
            <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
          </>
        }
      />

      <p id="cours-reserves" className="max-w-3xl border-l-2 border-accent pl-4 text-sm">
        <span className="text-text">Certains cours sont visibles après connexion.</span>{" "}
        <Link
          to="/sources#cours-reserves"
          className="text-accent-text underline underline-offset-4"
        >
          Pourquoi ?
        </Link>
      </p>

      <div className="flex flex-col gap-4">
        <div
          role="group"
          aria-label="Filtres des instruments"
          className="glass-bar flex flex-col gap-2 rounded-card border border-border p-2 lg:flex-row lg:flex-wrap lg:items-center"
        >
          <label className="relative block lg:w-56 lg:shrink-0">
            <span className="sr-only">Rechercher un instrument</span>
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
            />
            <input
              type="search"
              value={query.text}
              maxLength={50}
              placeholder="Symbole ou nom : KO, Airbus, or…"
              onChange={(event) => {
                show({ ...query, text: event.target.value });
              }}
              className="min-h-11 w-full rounded-field border border-border bg-surface-1 pr-3 pl-9 text-sm text-text placeholder:text-text-muted"
            />
          </label>
          <div className="min-w-0 flex-1">
            <FilterPills<AssetClass>
              label="Classe d'actifs"
              value={query.assetClass}
              allOption={{ label: "Toutes", count: catalogue?.totalCount ?? null }}
              options={ASSET_CLASSES.map((assetClass) => ({
                value: assetClass,
                label: ASSET_CLASS_LABELS[assetClass].plural,
                count: classCounts.get(assetClass) ?? (catalogue === null ? null : 0),
              }))}
              onChange={(assetClass) => {
                show({ ...query, assetClass });
              }}
            />
          </div>
          <TogglePill
            label="Ouverts maintenant"
            count={catalogue?.facets.tradableNow ?? null}
            isPressed={query.isTradableNow}
            onChange={(isTradableNow) => {
              show({ ...query, isTradableNow });
            }}
          />
        </div>

        <ActiveFilterChips
          label="Filtres actifs"
          filters={filters.map((filter) => ({
            key: filter.key,
            label: filter.label,
            onRemove: () => {
              show(filter.without);
            },
          }))}
          onClearAll={() => {
            show({ ...EMPTY_CATALOGUE_QUERY, text: query.text });
          }}
        />
        {/* Le nom d'une place élargit sa colonne : la liste les attend, sans jamais en dépendre */}
        {catalogue !== null && !isLoadingPlaces ? (
          catalogue.items.length === 0 ? (
            <EmptyState
              title="Aucun instrument ne correspond"
              description="Essayez un symbole (KO), un nom (Airbus) ou une autre classe d'actifs."
            />
          ) : (
            <>
              <p className="text-sm text-text-muted">
                <span className="font-numeric">{formatPlainNumber(catalogue.totalCount)}</span>{" "}
                {catalogue.totalCount > 1 ? "instruments" : "instrument"}
              </p>
              <PublicInstrumentTable
                rows={catalogue.items}
                placesByCode={placesByCode}
                sort={query.sort}
                onSortChange={(sort) => {
                  show({ ...query, sort });
                }}
              />
              <Pagination
                page={catalogue.page}
                pageCount={Math.ceil(catalogue.totalCount / PUBLIC_PAGE_SIZE)}
                totalCount={catalogue.totalCount}
                itemLabel="instruments"
                onPageChange={(next) => {
                  show(query, next);
                }}
              />
            </>
          )
        ) : error !== null ? (
          <ErrorState message="Le catalogue est indisponible pour le moment." onRetry={retry} />
        ) : (
          <div aria-busy="true" className="flex flex-col gap-2">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
