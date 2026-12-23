import { useState } from "react";

import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "@/features/markets/utils/labels";
import { formatPrice } from "@/features/markets/utils/price-format";
import {
  type AdminInstrumentResponse,
  InstrumentSort,
  InstrumentStatusFilter,
} from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { parseTableView, useTableState } from "@/shared/lib/table-state";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { AdminTable, type AdminTableColumn } from "@/shared/ui/AdminTable";
import { Card } from "@/shared/ui/Card";
import { ColumnPicker } from "@/shared/ui/ColumnPicker";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FiltersDialog } from "@/shared/ui/FiltersDialog";
import { Pagination } from "@/shared/ui/Pagination";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import {
  DEFAULT_INSTRUMENTS_VIEW,
  INSTRUMENT_FILTERS_SCHEMA,
  type InstrumentFilters,
  NO_INSTRUMENT_FILTERS,
  useInstrumentChoices,
  useManagedInstruments,
} from "../hooks/useManagedInstruments";
import { termsSummary } from "../utils/instrument-admin";
import { ExportCsvButton } from "./ExportCsvButton";
import { InstrumentDetailPanel } from "./InstrumentDetailPanel";
import { SavedViewsMenu } from "./SavedViewsMenu";

const STATUS_OPTIONS = [
  { value: InstrumentStatusFilter.ACTIVE, label: "Actifs", accessibleName: "Actifs" },
  { value: InstrumentStatusFilter.ARCHIVED, label: "Archivés", accessibleName: "Archivés" },
  { value: InstrumentStatusFilter.ALL, label: "Tous", accessibleName: "Tous" },
];

function assetClassOf(value: string): InstrumentFilters["assetClass"] {
  return ASSET_CLASSES.find((assetClass) => assetClass === value) ?? "";
}

/**
 * Instruments du catalogue (ADM-02, refonte 2 ADR-022 D11, B3 ADR-022 D14) : la recherche,
 * l'état et la fenêtre « Filtres » sur une barre, les outils du tableau à droite (vues
 * enregistrées, colonnes choisies, export CSV) ; tri et pagination par le serveur ; détail et
 * actions (modifier, archiver, réactiver) dans un panneau latéral. Un instrument archivé n'est
 * plus coté ni affiché ; rien n'est supprimé.
 */
export function InstrumentsPanel() {
  const timezone = usePreferencesStore((state) => state.timezone);
  const table = useTableState<InstrumentFilters>(DEFAULT_INSTRUMENTS_VIEW);
  const list = useManagedInstruments(table.filters, table.sort, table.page);
  const choices = useInstrumentChoices();
  const [openedSymbol, setOpenedSymbol] = useState<string | null>(null);
  const filters = table.filters;
  const marketNames = new Map(
    (choices?.markets ?? []).flatMap((item) =>
      item.markets.map((market) => [market.code, market.name] as const),
    ),
  );
  const marketsOfClass =
    filters.assetClass === ""
      ? [...marketNames.keys()]
      : (choices?.markets
          .find((item) => item.assetClass === filters.assetClass)
          ?.markets.map((market) => market.code) ?? []);

  const chips: { key: string; label: string; without: InstrumentFilters }[] = [
    ...(filters.query.trim() === ""
      ? []
      : [
          {
            key: "query",
            label: `« ${filters.query.trim()} »`,
            without: { ...filters, query: "" },
          },
        ]),
    ...(filters.assetClass === ""
      ? []
      : [
          {
            key: "assetClass",
            label: ASSET_CLASS_LABELS[filters.assetClass].plural,
            without: { ...filters, assetClass: "" as const },
          },
        ]),
    ...(filters.marketCode === ""
      ? []
      : [
          {
            key: "marketCode",
            label: marketNames.get(filters.marketCode) ?? filters.marketCode,
            without: { ...filters, marketCode: "" },
          },
        ]),
  ];

  const columns: AdminTableColumn<AdminInstrumentResponse>[] = [
    {
      key: "instrument",
      header: "Instrument",
      isRequired: true,
      sortKey: InstrumentSort.NAME,
      render: (item) => (
        // Le nom d'un instrument est une donnée, pas un libellé (ADR-065 D4)
        <span data-audit-content="" className="flex flex-col">
          <span>{item.name}</span>
          <span className="font-numeric text-sm font-normal text-text-muted">
            {item.symbol} · {ASSET_CLASS_LABELS[item.assetClass].singular}
          </span>
        </span>
      ),
    },
    {
      key: "market",
      header: "Place",
      sortKey: InstrumentSort.MARKET,
      render: (item) => (
        <span className="flex flex-col">
          <span className="min-w-36">{marketNames.get(item.marketCode) ?? item.marketCode}</span>
          <span className="font-numeric text-sm text-text-muted">{item.currency}</span>
        </span>
      ),
    },
    { key: "terms", header: "Caractéristiques", render: termsSummary },
    {
      key: "price",
      header: "Prix de départ",
      isNumeric: true,
      render: (item) => (
        <span className="whitespace-nowrap">
          {formatPrice(item.referencePrice, item.tickSize)} {item.currency}
        </span>
      ),
    },
    {
      key: "provider",
      header: "Chez Yahoo",
      render: (item) =>
        item.historySymbol === null ? (
          <span className="text-text-muted">—</span>
        ) : (
          <span className="font-numeric">{item.historySymbol}</span>
        ),
    },
    {
      key: "status",
      header: "État",
      render: (item) =>
        item.isActive ? "Actif" : <span className="text-text-muted">Archivé</span>,
    },
    {
      key: "updatedAt",
      header: "Modifié le",
      isNumeric: true,
      sortKey: InstrumentSort.UPDATED,
      firstDirection: "DESC",
      render: (item) => formatDateTime(item.updatedAt, timezone),
    },
  ];

  return (
    // La liste et sa barre d'outils : l'objet principal de la page (EXT-243, partie C)
    <div className="min-w-0" data-primary>
      <Card title="Instruments" description="Un instrument n'entre que par l'import du catalogue.">
        <div className="flex flex-col gap-4">
          {/* Une barre : la recherche, l'état, les filtres, puis les outils du tableau à droite */}
          <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end lg:min-w-[22rem] lg:flex-1 2xl:min-w-[32rem]">
              <TextField
                label="Rechercher un instrument"
                type="search"
                value={filters.query}
                maxLength={50}
                onChange={(event) => {
                  table.setFilters({ ...filters, query: event.target.value });
                }}
                placeholder="Symbole, nom, ISIN : KO, Société Générale…"
                className="min-w-0 flex-1"
              />
              <div className="flex shrink-0 flex-wrap items-end gap-2">
                <SegmentedControl
                  label="État des instruments"
                  value={filters.status}
                  options={STATUS_OPTIONS}
                  onChange={(status) => {
                    table.setFilters({ ...filters, status });
                  }}
                />
                <FiltersDialog
                  title="Filtrer les instruments"
                  description="La liste se met à jour derrière à chaque choix."
                  activeCount={
                    (filters.assetClass === "" ? 0 : 1) + (filters.marketCode === "" ? 0 : 1)
                  }
                  resultCount={list.isLoading ? null : list.totalCount}
                  resultLabels={{ one: "instrument", other: "instruments" }}
                  onClear={() => {
                    table.setFilters({ ...filters, assetClass: "", marketCode: "" });
                  }}
                >
                  <SelectField
                    label="Classe d'actifs"
                    value={filters.assetClass}
                    onChange={(event) => {
                      table.setFilters({
                        ...filters,
                        assetClass: assetClassOf(event.target.value),
                        marketCode: "",
                      });
                    }}
                    options={[
                      { value: "", label: "Toutes les classes" },
                      ...ASSET_CLASSES.map((assetClass) => ({
                        value: assetClass,
                        label: ASSET_CLASS_LABELS[assetClass].plural,
                      })),
                    ]}
                  />
                  <SelectField
                    label="Place"
                    value={filters.marketCode}
                    onChange={(event) => {
                      table.setFilters({ ...filters, marketCode: event.target.value });
                    }}
                    options={[
                      { value: "", label: "Toutes les places" },
                      ...[...new Set(marketsOfClass)].map((code) => ({
                        value: code,
                        label: marketNames.get(code) ?? code,
                      })),
                    ]}
                  />
                </FiltersDialog>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <SavedViewsMenu
                screen="ADMIN_INSTRUMENTS"
                current={{ ...table.view }}
                onApply={(state) => {
                  const view = parseTableView(state, INSTRUMENT_FILTERS_SCHEMA);
                  if (view !== null) {
                    table.apply(view);
                  }
                  return view !== null;
                }}
              />
              <ColumnPicker
                columns={columns}
                visibleColumns={table.columns}
                onChange={table.setColumns}
              />
              <ExportCsvButton
                url={list.exportUrl}
                fileName="instruments-floorlight.csv"
                itemLabels={{ one: "instrument", other: "instruments" }}
              />
            </div>
          </div>
          <ActiveFilterChips
            filters={chips.map((chip) => ({
              key: chip.key,
              label: chip.label,
              onRemove: () => {
                table.setFilters(chip.without);
              },
            }))}
            onClearAll={() => {
              table.setFilters({ ...NO_INSTRUMENT_FILTERS, status: filters.status });
            }}
          />
          {list.isLoading && (
            <div aria-busy="true">
              <Skeleton className="h-96 w-full" />
            </div>
          )}
          {list.error !== null && (
            <ErrorState
              message={toProblem(list.error).detail}
              correlationId={toProblem(list.error).correlationId}
              onRetry={list.retry}
            />
          )}
          {!list.isLoading && list.error === null && (
            <>
              <AdminTable
                caption="Instruments du catalogue"
                columns={columns}
                visibleColumns={table.columns}
                rows={list.instruments}
                getRowId={(item) => item.symbol}
                sort={table.sort}
                onSortChange={table.setSort}
                onOpenRow={(item) => {
                  setOpenedSymbol(item.symbol);
                }}
                isRefreshing={list.isRefreshing}
                emptyState={
                  <EmptyState
                    title="Aucun instrument ne correspond"
                    description="Essayez un autre mot, ou affichez tous les instruments, archivés compris."
                    image="registre"
                  />
                }
              />
              <Pagination
                page={table.page}
                pageCount={list.pageCount}
                totalCount={list.totalCount}
                itemLabel="instruments"
                onPageChange={table.setPage}
              />
            </>
          )}
        </div>
        <InstrumentDetailPanel
          symbol={openedSymbol}
          marketNames={marketNames}
          onClose={() => {
            setOpenedSymbol(null);
          }}
        />
      </Card>
    </div>
  );
}
