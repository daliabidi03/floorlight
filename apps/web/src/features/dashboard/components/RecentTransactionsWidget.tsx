import { Link } from "react-router";

import { ORDER_TYPE_LABELS, SIDE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatNumber, formatPlainNumber } from "@/shared/i18n/format";
import { useListExecutions } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { transactionsTakeaway } from "../utils/dashboard-text";

/** Décimales d'un montant d'argent (CLAUDE.md §3). */
const MONEY_DIGITS = 2;

const RECENT_COUNT = 5;

/** Les cinq dernières exécutions du portefeuille choisi (TRD-05) ; l'historique complet à côté. */
export function RecentTransactionsWidget({
  portfolioId,
  title,
}: {
  portfolioId: string;
  title: string;
}) {
  const query = useListExecutions({ portfolioId, page: 0, size: RECENT_COUNT });
  const timezone = usePreferencesStore((state) => state.timezone);
  const items = query.data?.status === 200 ? query.data.data.items : null;
  const problem = query.error === null ? null : toProblem(query.error);
  return (
    <Card
      title={title}
      description="Les cinq dernières exécutions de ce portefeuille."
      actions={
        <Link
          to={`/transactions?portfolio=${portfolioId}`}
          className="text-sm font-medium text-accent-text underline"
        >
          Tout l'historique
        </Link>
      }
    >
      {query.isPending && <Skeleton className="h-24 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={() => void query.refetch()}
        />
      )}
      {items !== null && items.length === 0 && (
        <EmptyState
          title="Aucune transaction"
          isCompact
          description="Vos ordres exécutés apparaîtront ici."
          action={
            <Link to="/trade" className="font-medium text-accent-text underline">
              Passer un ordre
            </Link>
          }
        />
      )}
      {items !== null && items.length > 0 && (
        <ul aria-label="Dernières transactions" className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <li
              key={item.executionId}
              className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm"
            >
              <span>
                {SIDE_LABELS[item.side]} de {formatPlainNumber(item.quantity)} {item.symbol}
                <span className="block text-xs text-text-muted">
                  {formatDateTime(item.executedAt, timezone)} · {ORDER_TYPE_LABELS[item.orderType]}
                </span>
              </span>
              <span className="font-numeric whitespace-nowrap">
                {/* Un montant : deux décimales toujours (« 1 823,50 », jamais « 1 823,5 ») */}
                {formatNumber(item.notional, MONEY_DIGITS)} {item.currency}
              </span>
            </li>
          ))}
        </ul>
      )}
      {items !== null && items.length > 0 && (
        <TakeawayLine>{transactionsTakeaway(items, timezone)}</TakeawayLine>
      )}
    </Card>
  );
}
