import { formatDate, formatPercent } from "@/shared/i18n/format";
import type {
  LiveDecisionResponse,
  LiveStrategyResponse,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLiveStrategy, useStopLiveStrategy } from "../hooks/useLiveStrategies";
import { money } from "../utils/backtest-format";
import { actionLabel, gapSentence } from "../utils/live-strategies";

function decisionText(decision: LiveDecisionResponse): string {
  return decision.refusal === null
    ? decision.reason
    : `${decision.reason} Ordre non passé : ${decision.refusal}`;
}

/** Une stratégie en direct : l'écart au backtest, et chaque décision expliquée. */
function LiveStrategyBody({ strategy }: { strategy: LiveStrategyResponse }) {
  const { detail, error, retry } = useLiveStrategy(strategy.id);
  const stop = useStopLiveStrategy(strategy.id);
  if (error !== null) {
    return <ErrorState message={toProblem(error).detail} onRetry={retry} />;
  }
  if (detail === null) {
    return <Skeleton className="h-40 w-full" />;
  }
  return (
    <div className="mt-4 flex flex-col gap-4">
      {detail.gap === null ? (
        <p className="text-sm text-text-muted">
          Aucune séance close depuis le lancement : l'écart au backtest viendra ensuite.
        </p>
      ) : (
        <div className="flex flex-col gap-1 text-sm">
          <p className="text-text">{gapSentence(detail.gap)}</p>
          <p className="text-text-muted">
            À la clôture du {formatDate(detail.gap.lastDay)} : marche réelle{" "}
            {money(detail.gap.liveValue, strategy.currency)} ({formatPercent(detail.gap.liveReturn)}
            ), backtest {money(detail.gap.backtestValue, strategy.currency)} (
            {formatPercent(detail.gap.backtestReturn)}).
          </p>
        </div>
      )}
      <DataTable<LiveDecisionResponse>
        caption="Décisions de la stratégie"
        rows={detail.decisions}
        getRowId={(decision) => decision.id}
        csvFileName={`strategie-${strategy.symbol}.csv`}
        emptyState={
          <EmptyState
            title="Aucune décision pour l'instant"
            description="La stratégie décide après chaque clôture, quand la place est ouverte."
          />
        }
        columns={[
          {
            key: "day",
            header: "Clôture",
            render: (decision) => formatDate(decision.closeDay),
            csvValue: (decision) => decision.closeDay,
          },
          {
            key: "action",
            header: "Décision",
            render: (decision) => actionLabel(decision.action),
            csvValue: (decision) => actionLabel(decision.action),
          },
          {
            key: "reason",
            header: "Pourquoi",
            render: decisionText,
            csvValue: decisionText,
          },
        ]}
      />
      {strategy.status === "RUNNING" && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-text-muted">
            Arrêter ne vend rien : la position reste dans votre portefeuille.
          </p>
          <div>
            <Button variant="danger" onClick={stop.stop} disabled={stop.isStopping}>
              Arrêter la stratégie
            </Button>
          </div>
        </div>
      )}
      {stop.problem !== null && (
        <Notice tone="error" title="Arrêt impossible">
          {stop.problem}
        </Notice>
      )}
    </div>
  );
}

/** « Suivre » : ouvre le détail d'une stratégie en direct (EXT-16). */
export function LiveStrategyDetails({ strategy }: { strategy: LiveStrategyResponse }) {
  return (
    <Modal
      isWide
      title={`${strategy.name} sur ${strategy.symbol}`}
      description="Argent virtuel, aucun conseil en investissement."
      trigger={
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Suivre ${strategy.name} sur ${strategy.symbol}`}
        >
          Suivre
        </Button>
      }
    >
      <LiveStrategyBody strategy={strategy} />
    </Modal>
  );
}
