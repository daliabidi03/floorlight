import { Link } from "react-router";

import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useWatchlist } from "@/features/markets/hooks/useWatchlist";
import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { SymbolLogo } from "@/features/markets/components/SymbolLogo";
import type { WatchedInstrumentResponse } from "@/shared/lib/api/generated/core-api";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les premières lignes de la liste, au bas de la barre : le reste est au tableau de bord. */
const SHOWN_ITEMS = 5;
/** Le pas de cotation d'un instrument absent du catalogue : deux décimales. */
const DEFAULT_TICK_SIZE = "0.01";

/**
 * Ma liste de suivi, compacte, au bas de la barre latérale (EXT-89) : logo, symbole, dernier cours
 * et variation du jour, en direct, lus dans l'API. Un instrument se suit depuis sa fiche. Vide (ou
 * pas encore lue), la liste ne montre rien, pas même son titre (demande du 14/11/2026, ADR-077) :
 * « Marchés » est déjà quelques lignes plus haut dans la même barre.
 */
export function SidebarWatchlist() {
  const { watchlist, isLoading } = useWatchlist();
  const items = (watchlist?.items ?? []).slice(0, SHOWN_ITEMS);

  if (isLoading || items.length === 0) {
    return null;
  }
  return <WatchedLines items={items} />;
}

/**
 * Les lignes de la liste, avec leurs cours en direct. Le catalogue (pas de cotation, logos) n'est
 * lu que s'il y a des lignes à montrer : une liste vide ne coûte aucune requête de plus (NFR-01).
 * Un cours attend son pas de cotation : « 1,08 » ne devient pas « 1,0832 » sous les yeux (EXT-241).
 */
function WatchedLines({ items }: { items: WatchedInstrumentResponse[] }) {
  const { quotes } = useLiveQuotes(items.map((item) => item.symbol));
  const { instruments, isLoading: isCatalogueLoading } = useInstrumentCatalogue();
  const tickSizes = new Map(
    instruments.map((instrument) => [instrument.symbol, instrument.tickSize]),
  );
  return (
    <section aria-labelledby="sidebar-watchlist" className="border-t border-border px-3 pt-4 pb-3">
      <h2 id="sidebar-watchlist" className="px-3 pb-2 font-sans text-xs text-text-muted">
        Ma liste
      </h2>
      <ul className="flex flex-col">
        {items.map((item) => {
          const live = quotes[item.symbol];
          return (
            <li key={item.symbol}>
              <Link
                to={`/markets/${item.symbol}`}
                className="grid min-h-10 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-xl px-3 py-1 text-xs hover:bg-surface-2"
              >
                <SymbolLogo
                  symbol={item.symbol}
                  size="inline"
                  {...(item.name === null ? {} : { name: item.name })}
                />
                <span className="font-numeric font-medium text-text">{item.symbol}</span>
                {live === undefined ? (
                  <span className="text-text-muted">—</span>
                ) : isCatalogueLoading ? (
                  <Skeleton isInline className="h-4 w-12" />
                ) : (
                  <span className="flex flex-col items-end leading-tight">
                    <LivePrice
                      live={live}
                      tickSize={tickSizes.get(item.symbol) ?? DEFAULT_TICK_SIZE}
                    />
                    <PriceChange quote={live.quote} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
