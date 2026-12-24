import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { SymbolLogo } from "@/features/markets/components/SymbolLogo";
import { useInstrumentSearch } from "@/features/markets/hooks/useInstrumentSearch";
import { usePlaceRegistry } from "@/features/markets/hooks/usePlaceRegistry";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { countryName, matchesPlace } from "@/features/markets/utils/place-registry";
import { useBanks } from "@/features/stress-testing/hooks/useBanks";
import { useCrises } from "@/features/stress-testing/hooks/useCrises";
import { CommandPalette, type CommandPaletteItem } from "@/shared/ui/CommandPalette";

import { visibleNavigation } from "../navigation";

/** Ctrl+K (ou ⌘K sur Mac) : la recherche s'ouvre depuis n'importe quel écran. */
function isSearchShortcut(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
}

/** « ⌘K » sur un Mac, « Ctrl K » ailleurs : le raccourci que l'utilisateur tape vraiment. */
function shortcutText(): string {
  return /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";
}

const PLACE = "place:";
const PAGE = "page:";
const BANK = "bank:";
const CRISIS = "crisis:";
const PLACES_SHOWN = 4;
const OTHERS_SHOWN = 5;
const STRESS_PERMISSION = "stress_test:run";
const MATCHED_BY: Record<string, string> = {
  ISIN: "trouvé par son ISIN",
  SECTOR: "trouvé par son secteur",
};

function normalized(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function matches(text: string, query: string): boolean {
  const words = normalized(query.trim()).split(/\s+/).filter(Boolean);
  const target = normalized(text);
  return words.length > 0 && words.every((word) => target.includes(word));
}

/**
 * Où le bouton est posé : le champ de l'en-tête, le bouton carré encadré de l'en-tête quand la
 * place manque (EXT-236-R2), ou l'icône seule (dock d'un téléphone).
 */
export type GlobalSearchVariant = "header" | "square" | "icon";

const TRIGGER_CLASSES: Record<GlobalSearchVariant, string> = {
  header:
    "flex h-(--control-md) w-full items-center gap-2.5 rounded-field border border-border bg-surface-1 pr-3 pl-3 text-sm text-text-muted hover:border-text-faint hover:text-text @min-[13rem]/search:pr-14",
  square:
    "inline-flex size-10 items-center justify-center rounded-field border border-border bg-surface-1 text-text-muted hover:bg-surface-2 hover:text-text",
  icon: "flex h-13 min-w-11 flex-col items-center justify-center gap-0.5 rounded-field px-0.5 text-text-muted hover:bg-surface-2 hover:text-text",
};

/** Où mène un résultat choisi. */
function destination(id: string): string {
  if (id.startsWith(PLACE)) {
    return `/markets/places/${id.slice(PLACE.length)}`;
  }
  if (id.startsWith(PAGE)) {
    return id.slice(PAGE.length);
  }
  if (id.startsWith(BANK)) {
    return "/stress-testing?onglet=banks";
  }
  if (id.startsWith(CRISIS)) {
    return "/stress-testing?onglet=crises";
  }
  return `/markets/${id}`;
}

/**
 * Recherche globale de l'en-tête (EXT-196, docs/02 §7) : actifs (symbole, nom, ISIN, secteur, fautes
 * tolérées), places du monde, pages que le rôle peut ouvrir, et, pour qui lance des stress tests,
 * banques et crises. Banques, crises et places ne sont lues qu'à l'ouverture (ADR-094). Un seul
 * bouton à la fois dans la page : le raccourci n'est écouté qu'une fois.
 */
export function GlobalSearch({ variant }: { variant: GlobalSearchVariant }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { hasPermission } = useCurrentUser();
  const canStress = hasPermission(STRESS_PERMISSION);
  const search = useInstrumentSearch(query);
  const { registry } = usePlaceRegistry(isOpen);
  const { banks } = useBanks(isOpen && canStress);
  const { crises } = useCrises(isOpen && canStress);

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

  const hasQuery = query.trim() !== "";
  const places: CommandPaletteItem[] = hasQuery
    ? (registry?.places ?? [])
        .filter((place) => matchesPlace(place, query))
        .slice(0, PLACES_SHOWN)
        .map((place) => ({
          id: `${PLACE}${place.mic}`,
          title: `${place.name} · ${place.mic}`,
          subtitle: `Place de cotation · ${countryName(place.countryCode)}`,
        }))
    : [];
  const instruments: CommandPaletteItem[] = search.hits.map((hit) => ({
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
  const pages: CommandPaletteItem[] = visibleNavigation(hasPermission)
    .flatMap((group) => group.screens.map((screen) => ({ group, screen })))
    .filter(({ screen }) => matches(`${screen.label} ${screen.title}`, query))
    .slice(0, OTHERS_SHOWN)
    .map(({ group, screen }) => ({
      id: `${PAGE}${screen.path}`,
      title: screen.label,
      subtitle: `Page · ${group.label}`,
    }));
  const bankItems: CommandPaletteItem[] = (banks ?? [])
    .filter((bank) => matches(bank.name, query))
    .slice(0, OTHERS_SHOWN)
    .map((bank) => ({
      id: `${BANK}${bank.code}`,
      title: bank.name,
      subtitle: `Banque · ${bank.bankType === "ISLAMIC" ? "islamique" : "conventionnelle"}`,
    }));
  const crisisItems: CommandPaletteItem[] = (crises ?? [])
    .filter((crisis) => matches(`${crisis.name} ${crisis.country}`, query))
    .slice(0, OTHERS_SHOWN)
    .map((crisis) => ({
      id: `${CRISIS}${crisis.code}`,
      title: crisis.name,
      subtitle: `Crise rejouée · ${crisis.country} · ${String(crisis.firstYear)}`,
    }));
  const items = [...instruments, ...places, ...pages, ...bankItems, ...crisisItems];
  const emptyMessage =
    search.error !== null
      ? "La recherche est indisponible pour le moment. Réessayez dans un instant."
      : !hasQuery
        ? "Tapez un symbole (KO), un nom (Airbus), une page, une banque ou une crise."
        : search.isSearching
          ? "Recherche…"
          : "Rien ne correspond, même avec une faute de frappe. Essayez un symbole ou un nom.";

  return (
    <>
      {/* Le raccourci est posé sur la pilule, hors du bouton : le nom accessible contient alors
          tout le texte visible du bouton (WCAG 2.5.3) */}
      {/* Sa propre largeur décide de ce qu'il montre : le rappel du raccourci dès 11 rem,
          « Rechercher » dès 8 rem, la loupe seule en dessous (V-15) */}
      <div className={variant === "header" ? "@container/search relative w-full" : "contents"}>
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
          }}
          aria-keyshortcuts="Control+K Meta+K"
          aria-label="Rechercher dans Floorlight"
          title={
            variant === "header" ? undefined : `Rechercher dans Floorlight (${shortcutText()})`
          }
          className={TRIGGER_CLASSES[variant]}
        >
          <Search size={variant === "icon" ? 22 : 16} aria-hidden="true" className="shrink-0" />
          {variant === "icon" && (
            <span className="hidden text-xs leading-none min-[375px]:block">Rechercher</span>
          )}
          {variant === "header" && (
            <span className="hidden truncate @min-[8rem]/search:block">Rechercher</span>
          )}
        </button>
        {variant === "header" && (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-border bg-surface-2 px-1.5 py-px font-numeric text-xs whitespace-nowrap text-text-muted @min-[13rem]/search:block"
          >
            {shortcutText()}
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
        title="Rechercher"
        placeholder="Actif, page, banque ou crise : KO, Portefeuilles, BIAT, Brexit…"
        query={query}
        onQueryChange={setQuery}
        items={items}
        onSelect={(item) => {
          setIsOpen(false);
          setQuery("");
          void navigate(destination(item.id));
        }}
        emptyMessage={emptyMessage}
      />
    </>
  );
}
