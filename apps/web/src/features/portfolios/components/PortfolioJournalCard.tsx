import { formatAmount } from "@/shared/i18n/currencies";
import { formatDateTime } from "@/shared/i18n/format";
import type { PortfolioTransactionResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePortfolioJournal } from "../hooks/usePortfolios";
import { TRANSACTION_KIND_LABELS } from "../utils/labels";

/** Montant signé : « +100 000,00 USD » en entrée, « −2 502,00 USD » en sortie. */
function signedAmount(line: PortfolioTransactionResponse): string {
  const amount = formatAmount(line.amount, line.currency);
  return Number(line.amount) > 0 ? `+${amount}` : amount;
}

function journalColumns(timezone: string): DataTableColumn<PortfolioTransactionResponse>[] {
  return [
    {
      key: "occurredAt",
      header: "Date",
      render: (line) => (
        <span className="font-numeric whitespace-nowrap">
          {formatDateTime(line.occurredAt, timezone)}
        </span>
      ),
      sortValue: (line) => line.occurredAt,
      csvValue: (line) => line.occurredAt,
    },
    {
      key: "kind",
      header: "Mouvement",
      render: (line) => TRANSACTION_KIND_LABELS[line.kind],
      sortValue: (line) => TRANSACTION_KIND_LABELS[line.kind],
      csvValue: (line) => TRANSACTION_KIND_LABELS[line.kind],
    },
    {
      key: "amount",
      header: "Montant",
      isNumeric: true,
      render: (line) => (
        <span
          className={classNames(
            "whitespace-nowrap",
            Number(line.amount) > 0 && "text-gain-text",
            Number(line.amount) < 0 && "text-loss-text",
          )}
        >
          {signedAmount(line)}
        </span>
      ),
      sortValue: (line) => Number(line.amount),
      csvValue: (line) => line.amount,
    },
    {
      key: "cashAfter",
      header: "Liquidités après",
      glossaryCode: "available-cash",
      isNumeric: true,
      render: (line) => (
        <span className="whitespace-nowrap">{formatAmount(line.cashAfter, line.currency)}</span>
      ),
      sortValue: (line) => Number(line.cashAfter),
      csvValue: (line) => line.cashAfter,
    },
    {
      key: "description",
      header: "Détail",
      render: (line) => <span className="text-text-muted">{line.description}</span>,
      csvValue: (line) => line.description,
    },
  ];
}

/**
 * Journal des mouvements de liquidités (TRD-04, SEC-04) : chaque ligne est écrite une fois et ne
 * peut plus être modifiée ni effacée.
 */
export function PortfolioJournalCard({ portfolioId }: { portfolioId: string }) {
  const { lines, isLoading, error, retry } = usePortfolioJournal(portfolioId);
  const timezone = usePreferencesStore((state) => state.timezone);
  const problem = error === null ? null : toProblem(error);

  return (
    <Card
      title="Journal des mouvements"
      description="Chaque entrée et sortie de liquidités, dans l'ordre ; une ligne écrite ne change plus."
      actions={<InfoBubble code="transaction-journal" label="Journal des mouvements" />}
    >
      {isLoading && <Skeleton className="h-32 w-full" />}
      {problem !== null && (
        <ErrorState
          title="Impossible d'afficher le journal"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {lines !== null && (
        <DataTable
          caption="Journal des mouvements de liquidités"
          columns={journalColumns(timezone)}
          rows={[...lines].reverse()}
          getRowId={(line) => line.id}
          csvFileName={`floorlight-journal-${portfolioId}.csv`}
          emptyState={
            <EmptyState
              title="Aucun mouvement"
              description="Le capital initial apparaît ici dès l'ouverture du portefeuille."
            />
          }
        />
      )}
    </Card>
  );
}
