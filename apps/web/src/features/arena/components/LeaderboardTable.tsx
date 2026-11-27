import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatNumber, formatPercent, formatPoints, formatRate } from "@/shared/i18n/format";
import type { StandingResponse } from "@/shared/lib/api/generated/core-api";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { rankText } from "../utils/competition-text";

const RATIO_DECIMALS = 2;

function participantText(standing: StandingResponse): string {
  // « Trader (démo), vous » : jamais deux parenthèses de suite (jury, EXT-242)
  return standing.isMe ? `${standing.displayName}, vous` : standing.displayName;
}

/** Le classement ajusté au risque (F-ARN-01) : rang, score, rendement, drawdown et valeur. */
export function LeaderboardTable({
  standings,
  currency,
}: {
  standings: StandingResponse[];
  currency: ReferenceCurrency;
}) {
  return (
    <DataTable<StandingResponse>
      caption="Classement"
      rows={standings}
      getRowId={(standing) => String(standing.rank)}
      csvFileName="classement-du-concours.csv"
      emptyState={
        <EmptyState
          title="Personne n'est encore inscrit"
          description="Le classement se remplit avec les inscriptions : chacun y apparaît sous son nom d'affichage."
        />
      }
      columns={[
        {
          key: "rank",
          header: "Rang",
          render: (standing) => rankText(standing.rank),
          sortValue: (standing) => standing.rank,
          csvValue: (standing) => String(standing.rank),
        },
        {
          key: "participant",
          header: "Participant",
          render: (standing) =>
            standing.isMe ? (
              <strong>{participantText(standing)}</strong>
            ) : (
              participantText(standing)
            ),
          sortValue: (standing) => standing.displayName,
          csvValue: (standing) => participantText(standing),
        },
        {
          key: "score",
          header: "Score",
          glossaryCode: "competition-score",
          isNumeric: true,
          render: (standing) => formatPoints(standing.score),
          sortValue: (standing) => standing.score,
          csvValue: (standing) => String(standing.score),
        },
        {
          key: "totalReturn",
          header: "Rendement",
          glossaryCode: "period-return",
          isNumeric: true,
          render: (standing) => formatPercent(standing.totalReturn, RATIO_DECIMALS),
          sortValue: (standing) => standing.totalReturn,
          csvValue: (standing) => String(standing.totalReturn),
        },
        {
          key: "maxDrawdown",
          header: "Drawdown max.",
          glossaryCode: "max-drawdown",
          isNumeric: true,
          render: (standing) => formatRate(standing.maxDrawdown, RATIO_DECIMALS),
          sortValue: (standing) => standing.maxDrawdown,
          csvValue: (standing) => String(standing.maxDrawdown),
        },
        {
          // Par participant (EXT-155) : Sharpe quotidien (F-ARN-03) et ordres exécutés
          key: "sharpeRatio",
          header: "Sharpe",
          glossaryCode: "sharpe-ratio",
          isNumeric: true,
          render: (standing) =>
            standing.sharpeRatio === null ? "—" : formatNumber(standing.sharpeRatio, 2),
          sortValue: (standing) => standing.sharpeRatio ?? Number.NEGATIVE_INFINITY,
          csvValue: (standing) =>
            standing.sharpeRatio === null ? "" : String(standing.sharpeRatio),
        },
        {
          key: "orderCount",
          header: "Ordres",
          isNumeric: true,
          render: (standing) => formatNumber(standing.orderCount, 0),
          sortValue: (standing) => standing.orderCount,
          csvValue: (standing) => String(standing.orderCount),
        },
        {
          key: "totalValue",
          header: "Valeur",
          glossaryCode: "total-value",
          isNumeric: true,
          render: (standing) => formatAmount(standing.totalValue, currency),
          sortValue: (standing) => Number(standing.totalValue),
          csvValue: (standing) => standing.totalValue,
        },
      ]}
    />
  );
}
