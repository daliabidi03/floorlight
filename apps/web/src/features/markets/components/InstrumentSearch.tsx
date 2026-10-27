import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { CommandPalette } from "@/shared/ui/CommandPalette";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { ASSET_CLASS_LABELS } from "../utils/labels";
import { filterInstruments } from "../utils/search";

/** Ctrl+K (ou Cmd+K sur Mac) : la recherche d'actif s'ouvre depuis n'importe quel écran. */
function isSearchShortcut(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
}

/** Recherche d'actif de la barre du haut (docs/02 §7) : bouton et raccourci Ctrl+K. */
export function InstrumentSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const catalogue = useInstrumentCatalogue();

  useEffect(() => {
    function openOnShortcut(event: KeyboardEvent) {
      if (isSearchShortcut(event)) {
        event.preventDefault();
        setIsOpen(true);
      }
    }
    window.addEventListener("keydown", openOnShortcut);
    return () => {
      window.removeEventListener("keydown", openOnShortcut);
    };
  }, []);

  const items = filterInstruments(catalogue.instruments, query).map((instrument) => ({
    id: instrument.symbol,
    title: `${instrument.name} · ${instrument.symbol}`,
    subtitle: `${ASSET_CLASS_LABELS[instrument.assetClass].singular} · ${instrument.currency}`,
  }));
  const emptyMessage =
    catalogue.error !== null
      ? "Le catalogue est indisponible pour le moment. Réessayez dans un instant."
      : catalogue.isLoading
        ? "Chargement du catalogue…"
        : "Aucun instrument ne correspond. Essayez un symbole (KO) ou un nom (Airbus).";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
        }}
        aria-keyshortcuts="Control+K Meta+K"
        className="inline-flex min-h-10 items-center gap-2 rounded-field border border-border px-3 text-sm text-text-muted hover:text-text"
      >
        <Search size={16} aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Rechercher un actif</span>{" "}
        <kbd className="hidden rounded border border-border px-1.5 font-numeric text-xs md:inline">
          Ctrl K
        </kbd>
      </button>
      <CommandPalette
        open={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);
          if (!open) {
            setQuery("");
          }
        }}
        title="Rechercher un actif"
        placeholder="Symbole ou nom : KO, Airbus, pétrole…"
        query={query}
        onQueryChange={setQuery}
        items={items}
        onSelect={(item) => {
          setIsOpen(false);
          setQuery("");
          void navigate(`/markets/${item.id}`);
        }}
        emptyMessage={emptyMessage}
      />
    </>
  );
}
