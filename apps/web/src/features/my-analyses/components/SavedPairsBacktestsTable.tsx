import { ArrowLeftRight } from "lucide-react";

import { formatDate, formatDateTime, formatPercent } from "@/shared/i18n/format";
import type { PairsBacktestSummaryResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

/** Le résultat rouvert dans l'onglet « Trading de paires » des stratégies avancées. */
function pairsResultPath(backtestId: string): string {
  return `/academy/advanced-strategies?onglet=paires&resultat=${backtestId}`;
}

/**
 * Mes backtests de paires (FOR-04, UI-09) : chacun se rouvre dans les stratégies avancées ; la
 * liste s'exporte en CSV, avec les dates et les deux rendements à part.
 */
export function SavedPairsBacktestsTable({
  backtests,
}: {
  backtests: PairsBacktestSummaryResponse[];
}) {
  return (
    <DataTable<PairsBacktestSummaryResponse>
      caption="Mes backtests de paires"
      rows={backtests}
      getRowId={(backtest) => backtest.id}
      csvFileName="mes-backtests-de-paires.csv"
      csvOnlyColumns={[
        { header: "Instrument A", value: (backtest) => backtest.symbolA },
        { header: "Instrument B", value: (backtest) => backtest.symbolB },
        { header: "Devise", value: (backtest) => backtest.currency },
        { header: "Début", value: (backtest) => backtest.firstDay },
        { header: "Fin", value: (backtest) => backtest.lastDay },
        { header: "Calculé le", value: (backtest) => backtest.createdAt },
      ]}
      emptyState={
        <EmptyState
          isCompact
          icon={<ArrowLeftRight size={24} aria-hidden="true" />}
          title="Aucun backtest de paires"
          description="Testez deux instruments proches dans les stratégies avancées de l'Académie : le résultat se rangera ici."
          action={
            <ButtonLink to="/academy/advanced-strategies?onglet=paires" variant="secondary">
              Tester une paire
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "name",
          header: "Backtest",
          render: (backtest) => (
            <span className="flex flex-wrap items-center gap-2">
              {backtest.name}
              {backtest.isSynthetic && <DataBadge kind="synthetic" />}
            </span>
          ),
          sortValue: (backtest) => backtest.name,
          csvValue: (backtest) => backtest.name,
        },
        {
          key: "period",
          header: "Période",
          render: (backtest) =>
            `du ${formatDate(backtest.firstDay)} au ${formatDate(backtest.lastDay)}`,
          sortValue: (backtest) => backtest.firstDay,
          csvValue: (backtest) => `${backtest.firstDay} ${backtest.lastDay}`,
        },
        {
          key: "pairs",
          header: "Paire",
          isNumeric: true,
          render: (backtest) => formatPercent(backtest.pairsReturn),
          sortValue: (backtest) => backtest.pairsReturn,
          csvValue: (backtest) => csvDecimal(backtest.pairsReturn),
        },
        {
          key: "reference",
          header: "Achat-conservation",
          isNumeric: true,
          render: (backtest) => formatPercent(backtest.referenceReturn),
          sortValue: (backtest) => backtest.referenceReturn,
          csvValue: (backtest) => csvDecimal(backtest.referenceReturn),
        },
        {
          key: "createdAt",
          header: "Calculé le",
          render: (backtest) => formatDateTime(backtest.createdAt),
          sortValue: (backtest) => backtest.createdAt,
          csvValue: (backtest) => backtest.createdAt,
        },
        {
          key: "open",
          header: "Ouvrir",
          render: (backtest) => (
            <ButtonLink to={pairsResultPath(backtest.id)} variant="secondary" size="sm">
              Rouvrir <span className="sr-only">{backtest.name}</span>
            </ButtonLink>
          ),
        },
      ]}
    />
  );
}
