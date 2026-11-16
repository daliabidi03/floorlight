import { InstrumentChartCard } from "@/features/markets/components/InstrumentChartCard";
import { useInstrumentSheet } from "@/features/markets/hooks/useInstrumentSheet";
import { useWatchlist } from "@/features/markets/hooks/useWatchlist";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";

/** Le graphique de l'instrument en cours d'ordre, chargé une fois celui-ci choisi. */
function ChosenInstrumentChart({ symbol }: { symbol: string }) {
  const sheet = useInstrumentSheet(symbol);
  if (sheet.error !== null) {
    const problem = toProblem(sheet.error);
    return (
      <ErrorState
        message={problem.detail}
        correlationId={problem.correlationId}
        onRetry={sheet.retry}
      />
    );
  }
  if (sheet.instrument === null) {
    return <CandleSkeleton />;
  }
  return <InstrumentChartCard key={symbol} instrument={sheet.instrument} />;
}

/** Au plus six instruments proposés : une rangée, pas une liste à parcourir. */
const MAX_PICKS = 6;

/**
 * Les instruments négociables de ma liste de suivi, à choisir d'un clic (lot 2 du 14/11/2026) :
 * rien tant que la liste n'est pas là, ou si elle est vide.
 */
function WatchlistPicks({
  tradableSymbols,
  onPick,
}: {
  tradableSymbols: ReadonlySet<string>;
  onPick: (symbol: string) => void;
}) {
  const { watchlist } = useWatchlist();
  const picks = (watchlist?.items ?? [])
    .filter((item) => tradableSymbols.has(item.symbol))
    .slice(0, MAX_PICKS);
  if (picks.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-sm text-text-muted">Dans votre liste de suivi :</p>
      <ul aria-label="Ma liste de suivi" className="flex flex-wrap justify-center gap-2">
        {picks.map((item) => (
          <li key={item.symbol}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onPick(item.symbol);
              }}
            >
              <span aria-hidden="true">{item.symbol}</span>
              <span className="sr-only">
                Choisir {item.symbol}
                {item.name === null ? "" : ` (${item.name})`}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Colonne de gauche de l'écran Trader : le marché que l'on regarde avant de décider. */
export function TradeChartPanel({
  symbol,
  tradableSymbols,
  onPick,
}: {
  symbol: string;
  /** Les instruments que l'on peut trader : ceux de la liste de suivi qui en sont sont proposés. */
  tradableSymbols: ReadonlySet<string>;
  onPick: (symbol: string) => void;
}) {
  if (symbol === "") {
    return (
      <EmptyState
        image="telescripteur"
        title="Choisissez un instrument"
        description="Son graphique s'affiche ici : vous voyez le marché avant de décider."
        action={<WatchlistPicks tradableSymbols={tradableSymbols} onPick={onPick} />}
      />
    );
  }
  return <ChosenInstrumentChart symbol={symbol} />;
}
