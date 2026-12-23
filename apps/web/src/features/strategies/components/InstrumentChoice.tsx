import { Search } from "lucide-react";
import { useId, useState } from "react";

import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { rankInstruments } from "@/features/markets/utils/search";
import { classNames } from "@/shared/lib/class-names";
import { CommandPalette } from "@/shared/ui/CommandPalette";
import { SelectField } from "@/shared/ui/SelectField";
import { useHasPainted } from "@/shared/lib/use-has-painted";

import {
  browse,
  filterInstruments,
  hasFilter,
  type InstrumentFilters,
  NO_INSTRUMENT_FILTERS,
} from "../utils/instrument-filter";

interface InstrumentChoiceProps {
  symbol: string;
  onChoose: (symbol: string) => void;
  error?: string | undefined;
  /** Classes proposées ; par défaut, toutes celles qui se négocient (un indice se suit seulement). */
  assetClasses?: readonly AssetClass[];
  label?: string;
  /** Titre de la recherche et message quand rien ne correspond. */
  searchTitle?: string;
  emptyMessage?: string;
  /** Un défaut dit avant le lancement : historique trop court pour ce calcul (EXT-33). */
  warning?: string | null;
  /** Sur un formulaire ouvert sans instrument, lire le catalogue à la première recherche. */
  loadsOnOpen?: boolean;
}

const TRADABLE_CLASSES: readonly AssetClass[] = ["EQUITY", "BOND", "COMMODITY", "FOREX"];

/**
 * L'instrument d'un calcul (EXT-33) : un bouton qui ouvre la recherche de tout le catalogue (la même
 * que Ctrl+K), réduite aux instruments négociables (un indice se suit, il ne s'achète pas) ou aux
 * classes demandées, avec des filtres par classe, place et devise ; sans texte, la liste filtrée se
 * parcourt par ordre alphabétique. Tout se fait au clavier.
 */
export function InstrumentChoice({
  symbol,
  onChoose,
  error,
  assetClasses = TRADABLE_CLASSES,
  label = "Instrument",
  searchTitle = "Choisir l'instrument du backtest",
  emptyMessage = "Aucun instrument négociable ne correspond. Essayez un symbole (KO) ou un nom.",
  warning = null,
  loadsOnOpen = false,
}: InstrumentChoiceProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<InstrumentFilters>(NO_INSTRUMENT_FILTERS);
  const { markets } = useMarketStatuses();
  const labelId = useId();
  const warningId = useId();
  const valueId = useId();
  const errorId = useId();
  // Le catalogue entier (380 Ko) après le premier affichage (EXT-233) : il ne le retarde plus
  const hasPainted = useHasPainted();
  const catalogue = useInstrumentCatalogue(hasPainted && (!loadsOnOpen || isOpen || symbol !== ""));
  const tradable = catalogue.instruments.filter((instrument) =>
    assetClasses.includes(instrument.assetClass),
  );
  const chosen = tradable.find((instrument) => instrument.symbol === symbol);
  const filtered = filterInstruments(tradable, filters);
  const shown =
    query.trim() === "" && hasFilter(filters) ? browse(filtered) : rankInstruments(filtered, query);
  const marketName = (code: string) => markets.find((market) => market.code === code)?.name ?? code;
  const optionsOf = (values: string[], label: (value: string) => string) =>
    [...new Set(values)]
      .map((value) => ({ value, label: label(value) }))
      .sort((first, second) => first.label.localeCompare(second.label, "fr"));
  const items = shown.map((instrument) => ({
    id: instrument.symbol,
    title: `${instrument.name} · ${instrument.symbol}`,
    subtitle: `${ASSET_CLASS_LABELS[instrument.assetClass].singular} · ${instrument.currency}`,
  }));
  return (
    <div className="flex flex-col gap-1">
      <span id={labelId} className="text-sm font-medium text-text">
        {label}
      </span>
      <button
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={
          [error === undefined ? null : errorId, warning === null ? null : warningId]
            .filter((id) => id !== null)
            .join(" ") || undefined
        }
        onClick={() => {
          setIsOpen(true);
        }}
        className={classNames(
          "flex min-h-11 items-center justify-between gap-3 rounded-field border bg-surface-1 px-3 text-left text-sm hover:border-text-muted",
          error === undefined ? "border-border" : "border-loss",
        )}
      >
        <span id={valueId} className={chosen === undefined ? "text-text-muted" : "text-text"}>
          {chosen === undefined
            ? "Choisir un instrument"
            : `${chosen.name} · ${chosen.symbol} · ${chosen.currency}`}
        </span>
        <Search size={16} aria-hidden="true" className="text-text-muted" />
      </button>
      {error !== undefined && (
        <p id={errorId} className="text-sm text-loss-text">
          {error}
        </p>
      )}
      {warning !== null && (
        <p id={warningId} role="alert" className="text-sm text-warning-text">
          {warning}
        </p>
      )}
      <CommandPalette
        open={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);
          if (!open) {
            setQuery("");
          }
        }}
        title={searchTitle}
        placeholder="Symbole ou nom : KO, Airbus, or…"
        query={query}
        onQueryChange={setQuery}
        items={items}
        onSelect={(item) => {
          setIsOpen(false);
          setQuery("");
          onChoose(item.id);
        }}
        emptyMessage={catalogue.isLoading ? "Chargement du catalogue…" : emptyMessage}
        toolbar={
          <div className="flex flex-col gap-2">
            <div
              role="group"
              aria-label="Filtres du catalogue"
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {assetClasses.length > 1 && (
                <SelectField
                  label="Classe"
                  value={filters.assetClass}
                  onChange={(event) => {
                    const value = assetClasses.find((item) => item === event.target.value) ?? "";
                    setFilters({ ...filters, assetClass: value });
                  }}
                  options={[
                    { value: "", label: "Toutes" },
                    ...assetClasses.map((assetClass) => ({
                      value: assetClass,
                      label: ASSET_CLASS_LABELS[assetClass].plural,
                    })),
                  ]}
                />
              )}
              <SelectField
                label="Place"
                value={filters.marketCode}
                onChange={(event) => {
                  setFilters({ ...filters, marketCode: event.target.value });
                }}
                options={[
                  { value: "", label: "Toutes" },
                  ...optionsOf(
                    tradable.map((instrument) => instrument.marketCode),
                    marketName,
                  ),
                ]}
              />
              <SelectField
                label="Devise"
                value={filters.currency}
                onChange={(event) => {
                  setFilters({ ...filters, currency: event.target.value });
                }}
                options={[
                  { value: "", label: "Toutes" },
                  ...optionsOf(
                    tradable.map((instrument) => instrument.currency),
                    (currency) => currency,
                  ),
                ]}
              />
            </div>
            <p className="text-xs text-text-muted" aria-live="polite">
              {filtered.length} {filtered.length > 1 ? "instruments" : "instrument"}
              {hasFilter(filters) ? " retenus par les filtres" : " au catalogue"}
              {query.trim() === "" && hasFilter(filters) && filtered.length > items.length
                ? ` ; les ${String(items.length)} premiers par ordre alphabétique, tapez pour affiner`
                : ""}
            </p>
          </div>
        }
      />
    </div>
  );
}
