import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { CommandPalette } from "@/shared/ui/CommandPalette";

import { useInstrumentSearch } from "../hooks/useInstrumentSearch";
import { ASSET_CLASS_LABELS } from "../utils/labels";

/** Ctrl+K (ou Cmd+K sur Mac) : la recherche d'actif s'ouvre depuis n'importe quel écran. */
function isSearchShortcut(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
}

const MATCHED_BY: Record<string, string> = {
  ISIN: "trouvé par son ISIN",
  SECTOR: "trouvé par son secteur",
};

/**
 * Recherche d'actif de la barre du haut (docs/02 §7), sur les pages publiques comme dans le
 * simulateur : bouton et raccourci Ctrl+K ; symbole, nom, ISIN ou secteur, fautes tolérées.
 */
export function InstrumentSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const search = useInstrumentSearch(query);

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

  const items = search.hits.map((hit) => ({
    id: hit.symbol,
    title: `${hit.name} · ${hit.symbol}`,
    subtitle: [
      ASSET_CLASS_LABELS[hit.assetClass].singular,
      hit.currency,
      MATCHED_BY[hit.matched] === undefined ? null : `${MATCHED_BY[hit.matched]} ${hit.isin ?? ""}`,
    ]
      .filter((part) => part !== null)
      .join(" · "),
  }));
  const emptyMessage =
    search.error !== null
      ? "La recherche est indisponible pour le moment. Réessayez dans un instant."
      : query.trim() === ""
        ? "Tapez un symbole (KO), un nom (Airbus), un ISIN ou un secteur (énergie)."
        : search.isSearching
          ? "Recherche…"
          : "Aucun instrument ne correspond, même avec une faute de frappe. Essayez un symbole ou un nom.";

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
        <span className="sr-only xl:not-sr-only">Rechercher un actif</span>{" "}
        <kbd className="hidden rounded border border-border px-1.5 font-numeric text-xs xl:inline">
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
        placeholder="Symbole, nom, ISIN ou secteur : KO, Airbus, énergie…"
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
