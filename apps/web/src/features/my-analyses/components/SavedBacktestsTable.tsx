import { FlaskConical } from "lucide-react";

import { formatDateTime, formatPercent } from "@/shared/i18n/format";
import type { BacktestSummaryResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { BacktestReportButton } from "@/features/strategies/components/BacktestReportButton";
import { money } from "@/features/strategies/utils/backtest-format";

import { letterOf, MAX_COMPARED_BACKTESTS } from "../utils/comparison";

const NO_VALUE = "—";

interface SavedBacktestsTableProps {
  backtests: BacktestSummaryResponse[];
  comparedIds: string[];
  onToggleCompared: (backtestId: string) => void;
}

function leaderOf(backtest: BacktestSummaryResponse) {
  return [...backtest.strategies].sort(
    (first, second) => second.totalReturn - first.totalReturn,
  )[0];
}

/**
 * Mes backtests enregistrés (UI-09) : chacun se rouvre dans l'écran Stratégies, se coche pour la
 * comparaison (lettre A à D) et s'exporte en PDF ; la liste elle-même s'exporte en CSV. Cinq
 * colonnes à l'écran ; le CSV sépare en plus l'instrument, la devise, les dates et le rendement.
 */
export function SavedBacktestsTable({
  backtests,
  comparedIds,
  onToggleCompared,
}: SavedBacktestsTableProps) {
  const isFull = comparedIds.length >= MAX_COMPARED_BACKTESTS;
  return (
    <DataTable<BacktestSummaryResponse>
      caption="Mes backtests"
      rows={backtests}
      getRowId={(backtest) => backtest.id}
      csvFileName="mes-backtests.csv"
      csvOnlyColumns={[
        { header: "Instrument", value: (backtest) => backtest.symbol },
        { header: "Devise", value: (backtest) => backtest.currency },
        { header: "Début", value: (backtest) => backtest.firstDay },
        { header: "Fin", value: (backtest) => backtest.lastDay },
        {
          header: "Rendement de la stratégie en tête",
          value: (backtest) => csvDecimal(leaderOf(backtest)?.totalReturn),
        },
        { header: "Calculé le", value: (backtest) => backtest.createdAt },
      ]}
      emptyState={
        <EmptyState
          isCompact
          icon={<FlaskConical size={24} aria-hidden="true" />}
          title="Aucun backtest enregistré"
          description="Chaque backtest calculé dans l'écran Stratégies est rangé ici, rouvrable et exportable."
          action={
            <ButtonLink to="/strategies" variant="secondary">
              Lancer un backtest
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "compared",
          header: "Comparer",
          render: (backtest) => {
            const rank = comparedIds.indexOf(backtest.id);
            const isCompared = rank >= 0;
            return (
              <label className="flex min-h-10 items-center gap-2">
                <input
                  type="checkbox"
                  checked={isCompared}
                  disabled={!isCompared && isFull}
                  onChange={() => {
                    onToggleCompared(backtest.id);
                  }}
                  aria-label={`Comparer ${backtest.name}`}
                  className="size-4 accent-[var(--accent)]"
                />
                {isCompared && (
                  <span className="font-numeric font-semibold text-text">{letterOf(rank)}</span>
                )}
              </label>
            );
          },
        },
        {
          key: "name",
          header: "Backtest",
          render: (backtest) => (
            <span className="flex flex-col items-start gap-1">
              <span className="font-medium whitespace-nowrap text-text">{backtest.name}</span>
              <span className="text-text-muted">
                Calculé le {formatDateTime(backtest.createdAt)}
              </span>
              <DataBadge kind={backtest.isSynthetic ? "synthetic" : "historical"} isCompact />
            </span>
          ),
          sortValue: (backtest) => backtest.createdAt,
          csvValue: (backtest) => backtest.name,
        },
        {
          key: "capital",
          header: "Capital de départ",
          isNumeric: true,
          render: (backtest) => (
            <span className="whitespace-nowrap">
              {money(backtest.initialCapital, backtest.currency)}
            </span>
          ),
          sortValue: (backtest) => Number(backtest.initialCapital),
          csvValue: (backtest) => csvDecimal(backtest.initialCapital),
        },
        {
          key: "leader",
          header: "En tête",
          render: (backtest) => {
            const leader = leaderOf(backtest);
            return leader === undefined ? (
              NO_VALUE
            ) : (
              <span className="flex flex-col gap-1">
                <span>{leader.name}</span>
                <span className="font-numeric text-text-muted">
                  {formatPercent(leader.totalReturn)}
                </span>
              </span>
            );
          },
          sortValue: (backtest) => leaderOf(backtest)?.totalReturn ?? 0,
          csvValue: (backtest) => leaderOf(backtest)?.name ?? "",
        },
        {
          key: "actions",
          header: "Actions",
          render: (backtest) => (
            <span className="flex flex-col items-start gap-2">
              <ButtonLink to={`/strategies?backtest=${backtest.id}`} variant="secondary" size="sm">
                Rouvrir <span className="sr-only">{backtest.name}</span>
              </ButtonLink>
              <BacktestReportButton backtest={backtest} />
            </span>
          ),
        },
      ]}
    />
  );
}
