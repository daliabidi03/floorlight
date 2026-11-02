import { Search } from "lucide-react";
import { useId, useState } from "react";

import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { rankInstruments } from "@/features/markets/utils/search";
import { classNames } from "@/shared/lib/class-names";
import { CommandPalette } from "@/shared/ui/CommandPalette";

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
}

const TRADABLE_CLASSES: readonly AssetClass[] = ["EQUITY", "BOND", "COMMODITY", "FOREX"];

/**
 * L'instrument d'un calcul : un bouton qui ouvre la recherche du catalogue (la même que Ctrl+K),
 * réduite aux instruments négociables (un indice se suit, il ne s'achète pas), ou aux classes
 * demandées (les actions seules pour le laboratoire des options).
 */
export function InstrumentChoice({
  symbol,
  onChoose,
  error,
  assetClasses = TRADABLE_CLASSES,
  label = "Instrument",
  searchTitle = "Choisir l'instrument du backtest",
  emptyMessage = "Aucun instrument négociable ne correspond. Essayez un symbole (KO) ou un nom.",
}: InstrumentChoiceProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const labelId = useId();
  const valueId = useId();
  const errorId = useId();
  const catalogue = useInstrumentCatalogue();
  const tradable = catalogue.instruments.filter((instrument) =>
    assetClasses.includes(instrument.assetClass),
  );
  const chosen = tradable.find((instrument) => instrument.symbol === symbol);
  const items = rankInstruments(tradable, query).map((instrument) => ({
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
        aria-describedby={error === undefined ? undefined : errorId}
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
      />
    </div>
  );
}
