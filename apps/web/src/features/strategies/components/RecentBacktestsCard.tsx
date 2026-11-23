import { Link } from "react-router";

import { useSavedBacktests } from "@/features/my-analyses/hooks/useSavedBacktests";
import { formatDate, formatPercent } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les cinq derniers suffisent pour reprendre son travail ; les autres sont dans « Mes analyses ». */
const SHOWN = 5;

/**
 * Les derniers backtests du compte, dans la colonne de droite tant qu'aucun résultat n'est ouvert
 * (EXT-236) : on reprend un calcul en un clic, sans quitter l'espace de travail. Lus dans la même
 * liste que « Mes analyses » (aucune nouvelle API).
 */
export function RecentBacktestsCard() {
  const { backtests, error, retry } = useSavedBacktests(true);
  return (
    <Card isPanel title="Derniers backtests">
      {backtests === null && error === null && <Skeleton className="h-40" />}
      {error !== null && (
        <ErrorState message="La liste de vos backtests est indisponible." onRetry={retry} />
      )}
      {backtests !== null && backtests.length === 0 && (
        <p className="text-sm text-text-muted">
          Vos backtests s'afficheront ici, du plus récent au plus ancien.
        </p>
      )}
      {backtests !== null && backtests.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {backtests.slice(0, SHOWN).map((backtest) => {
            const best = Math.max(...backtest.strategies.map((outcome) => outcome.totalReturn));
            return (
              <li key={backtest.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  to={`/strategies?backtest=${backtest.id}`}
                  className="group flex flex-col gap-0.5 rounded-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="text-sm font-medium text-text group-hover:underline">
                    {backtest.name}
                  </span>
                  <span className="flex flex-wrap justify-between gap-x-3 text-xs text-text-muted">
                    <span>
                      {backtest.strategies.length} stratégie
                      {backtest.strategies.length > 1 ? "s" : ""} · {formatDate(backtest.createdAt)}
                    </span>
                    <span className="font-numeric">meilleure {formatPercent(best)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
