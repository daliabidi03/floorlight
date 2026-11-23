import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router";

import { useSavedBacktests } from "@/features/my-analyses/hooks/useSavedBacktests";
import { formatDate, formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les cinq derniers suffisent pour reprendre son travail ; les autres sont dans « Mes analyses ». */
const SHOWN = 5;

/**
 * Les derniers backtests du compte, en frise (EXT-236, refaite par EXT-236-R2, image 1) : un
 * repère coché par calcul terminé, son nom, sa date et sa meilleure stratégie ; celui qui est
 * ouvert est marqué en bleu et en gras. On reprend un calcul en un clic, sans quitter l'espace de travail. Lus dans la
 * même liste que « Mes analyses » (aucune nouvelle API).
 */
export function RecentBacktestsTimeline({ currentId = null }: { currentId?: string | null }) {
  const { backtests, error, retry } = useSavedBacktests(true);
  if (error !== null) {
    return <ErrorState message="La liste de vos backtests est indisponible." onRetry={retry} />;
  }
  if (backtests === null) {
    return <Skeleton className="h-32" />;
  }
  if (backtests.length === 0) {
    return (
      <p className="text-sm text-text-muted">
        Vos backtests s'afficheront ici, du plus récent au plus ancien.
      </p>
    );
  }
  return (
    <ol aria-label="Derniers backtests" className="flex flex-col">
      {backtests.slice(0, SHOWN).map((backtest) => {
        const best = Math.max(...backtest.strategies.map((outcome) => outcome.totalReturn));
        const isCurrent = backtest.id === currentId;
        return (
          <li key={backtest.id} className="group relative flex gap-3 pb-4 last:pb-0">
            {/* Le fil de la frise, d'un repère au suivant */}
            <span
              aria-hidden="true"
              className="absolute top-6 bottom-0 left-[9px] w-px bg-border group-last:hidden"
            />
            <CheckCircle2
              size={20}
              aria-hidden="true"
              className={classNames(
                "relative mt-0.5 shrink-0 rounded-full bg-surface-1",
                isCurrent ? "text-accent-text" : "text-text-faint",
              )}
            />
            <Link
              to={`/strategies?backtest=${backtest.id}`}
              aria-current={isCurrent ? "page" : undefined}
              className="group/link flex min-w-0 flex-col gap-0.5 rounded-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span
                className={classNames(
                  "text-sm text-text group-hover/link:underline",
                  isCurrent ? "font-semibold" : "font-medium",
                )}
              >
                {backtest.name}
              </span>
              <span className="text-xs text-text-muted">
                {backtest.strategies.length} stratégie
                {backtest.strategies.length > 1 ? "s" : ""} · {formatDate(backtest.createdAt)} ·{" "}
                <span className="font-numeric">meilleure {formatPercent(best)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
