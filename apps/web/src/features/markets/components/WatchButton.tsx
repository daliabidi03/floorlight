import { Star } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import { useWatchlist } from "../hooks/useWatchlist";

/**
 * Suivre un instrument depuis sa fiche (EXT-42) : il rejoint ma liste de suivi du tableau de bord.
 * Bouton à bascule (`aria-pressed`) ; un refus (liste pleine) est dit sous le bouton.
 */
export function WatchButton({ symbol }: { symbol: string }) {
  const watchlist = useWatchlist();
  const isWatched = watchlist.isWatched(symbol);
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="secondary"
        aria-pressed={isWatched}
        disabled={watchlist.isChanging || watchlist.watchlist === null}
        onClick={() => {
          if (isWatched) {
            watchlist.unwatch(symbol);
          } else {
            watchlist.watch(symbol);
          }
        }}
        icon={
          <Star
            size={16}
            aria-hidden="true"
            className={isWatched ? "fill-current text-accent-text" : undefined}
          />
        }
      >
        {isWatched ? "Suivi" : "Suivre"}
      </Button>
      {watchlist.changeProblem !== null && (
        <p role="alert" className="max-w-xs text-sm text-loss-text">
          {watchlist.changeProblem}
        </p>
      )}
    </div>
  );
}
