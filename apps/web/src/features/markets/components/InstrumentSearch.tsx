import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { CommandPalette } from "@/shared/ui/CommandPalette";

import { useInstrumentSearch } from "../hooks/useInstrumentSearch";
import { usePlaceRegistry } from "../hooks/usePlaceRegistry";
import { ASSET_CLASS_LABELS } from "../utils/labels";
import { countryName, matchesPlace } from "../utils/place-registry";
import { SymbolLogo } from "./SymbolLogo";

/** Ctrl+K (ou Cmd+K sur Mac) : la recherche d'actif s'ouvre depuis n'importe quel écran. */
function isSearchShortcut(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
}

const PLACE_ID_PREFIX = "place:";
const PLACES_SHOWN = 4;
const MATCHED_BY: Record<string, string> = {
  ISIN: "trouvé par son ISIN",
  SECTOR: "trouvé par son secteur",
};

/** Où le bouton est posé : la pilule de la barre latérale, ou l'icône seule (barre repliée, dock). */
export type InstrumentSearchVariant = "sidebar" | "icon";

const TRIGGER_CLASSES: Record<InstrumentSearchVariant, string> = {
  sidebar:
    "flex min-h-10 w-full items-center gap-2 rounded-full border border-[color-mix(in_oklab,var(--text)_22%,transparent)] bg-bg pr-20 pl-3 text-sm text-text-muted hover:text-text",
  icon: "inline-flex size-10 items-center justify-center rounded-full text-text-muted hover:bg-surface-2 hover:text-text",
};

/**
 * Recherche d'actif (docs/02 §7) : la pilule de la barre latérale (EXT-89), l'icône seule quand la
 * barre est repliée ou dans le dock d'un téléphone ; raccourci Ctrl+K partout. Symbole, nom, ISIN
 * ou secteur, fautes tolérées. Les places du monde répondent aussi, par nom, ville, pays ou code MIC
 * (EXT-26). Un seul bouton à la fois dans la page : le raccourci n'est écouté qu'une fois.
 */
export function InstrumentSearch({ variant }: { variant: InstrumentSearchVariant }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const search = useInstrumentSearch(query);
  const { registry } = usePlaceRegistry(isOpen);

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

  const places =
    query.trim() === ""
      ? []
      : (registry?.places ?? [])
          .filter((place) => matchesPlace(place, query))
          .slice(0, PLACES_SHOWN)
          .map((place) => ({
            id: `${PLACE_ID_PREFIX}${place.mic}`,
            title: `${place.name} · ${place.mic}`,
            subtitle: `Place de cotation · ${countryName(place.countryCode)}`,
          }));
  const instruments = search.hits.map((hit) => ({
    id: hit.symbol,
    title: `${hit.name} · ${hit.symbol}`,
    visual: <SymbolLogo symbol={hit.symbol} name={hit.name} size="row" />,
    subtitle: [
      ASSET_CLASS_LABELS[hit.assetClass].singular,
      hit.currency,
      MATCHED_BY[hit.matched] === undefined ? null : `${MATCHED_BY[hit.matched]} ${hit.isin ?? ""}`,
    ]
      .filter((part) => part !== null)
      .join(" · "),
  }));
  const items = [...instruments, ...places];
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
      {/* Le raccourci est posé sur la pilule, hors du bouton : le nom accessible contient alors
          tout le texte visible du bouton (WCAG 2.5.3) */}
      <div className={variant === "sidebar" ? "relative" : "contents"}>
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
          }}
          aria-keyshortcuts="Control+K Meta+K"
          aria-label="Rechercher un actif"
          title={variant === "icon" ? "Rechercher un actif (Ctrl K)" : undefined}
          className={TRIGGER_CLASSES[variant]}
        >
          <Search size={16} aria-hidden="true" />
          {/* Un mot visible : la pilule tient sur une ligne dans la barre de 256 px */}
          {variant === "sidebar" && <span>Rechercher</span>}
        </button>
        {variant === "sidebar" && (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-full border border-border px-2 font-numeric text-xs whitespace-nowrap text-text-muted"
          >
            Ctrl K
          </kbd>
        )}
      </div>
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
          void navigate(
            item.id.startsWith(PLACE_ID_PREFIX)
              ? `/markets/places/${item.id.slice(PLACE_ID_PREFIX.length)}`
              : `/markets/${item.id}`,
          );
        }}
        emptyMessage={emptyMessage}
      />
    </>
  );
}
