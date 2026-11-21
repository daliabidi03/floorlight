import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useWatchlist } from "../hooks/useWatchlist";
import { focusChoicesOf } from "../utils/focus-choices";
import { MarketFocusChart } from "./MarketFocusChart";

/**
 * Le graphique « Évolution du cours » et ses choix (EXT-226), chargé à part : la bibliothèque de
 * graphiques et le catalogue entier ne pèsent pas sur le premier affichage de Marchés.
 */
export default function MarketFocusPanel() {
  const { instruments } = useInstrumentCatalogue();
  const watchlist = useWatchlist();
  const watchedSymbols = (watchlist.watchlist?.items ?? []).map((item) => item.symbol);
  return <MarketFocusChart choices={focusChoicesOf(instruments, watchedSymbols)} />;
}
