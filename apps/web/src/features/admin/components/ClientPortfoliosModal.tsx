import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import type {
  ClientPerformanceResponse,
  ClientPortfolioResponse,
} from "@/shared/lib/api/generated/core-api";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useClientPerformance } from "../hooks/useClientPerformances";
import { SignedAmount } from "./SignedAmount";
import { SignedReturn } from "./SignedReturn";

const COUNT_DIGITS = 0;

/** Les montants d'un portefeuille sont dans sa devise de référence (USD, EUR ou TND). */
function currencyOf(portfolio: ClientPortfolioResponse): ReferenceCurrency {
  return portfolio.currency as ReferenceCurrency;
}

const COLUMNS: DataTableColumn<ClientPortfolioResponse>[] = [
  { key: "name", header: "Portefeuille", render: (portfolio) => portfolio.name },
  {
    key: "capital",
    header: "Capital de départ",
    isNumeric: true,
    render: (portfolio) => formatAmount(portfolio.initialCapital, currencyOf(portfolio)),
  },
  {
    key: "value",
    header: "Valeur",
    isNumeric: true,
    render: (portfolio) => (
      <span className="whitespace-nowrap font-numeric">
        {formatAmount(portfolio.totalValue, currencyOf(portfolio))}
        {!portfolio.isValuationComplete && (
          <span className="block text-xs text-text-muted">estimée</span>
        )}
      </span>
    ),
  },
  {
    key: "profit",
    header: "Gain",
    isNumeric: true,
    render: (portfolio) => (
      <SignedAmount amount={portfolio.profitSinceStart} currency={currencyOf(portfolio)} />
    ),
  },
  {
    key: "return",
    header: "Rendement",
    isNumeric: true,
    render: (portfolio) => <SignedReturn ratio={portfolio.returnRatio} />,
  },
  {
    key: "positions",
    header: "Positions ouvertes",
    isNumeric: true,
    render: (portfolio) => formatNumber(portfolio.openPositionCount, COUNT_DIGITS),
  },
];

/** Les portefeuilles d'un client, chacun dans sa devise, au cours du moment (ADM-09). */
export function ClientPortfoliosModal({
  client,
  onClose,
}: {
  client: ClientPerformanceResponse | null;
  onClose: () => void;
}) {
  const { detail, isLoading, error, retry } = useClientPerformance(client?.clientId ?? null);
  return (
    <Modal
      open={client !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={client === null ? "Portefeuilles" : `Portefeuilles de ${client.displayName}`}
      description="Chaque portefeuille dans sa devise de référence, au cours et au taux du moment."
    >
      {isLoading && (
        <div aria-busy="true">
          <Skeleton className="h-32 w-full" />
        </div>
      )}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {detail !== null && (
        <DataTable
          caption={`Portefeuilles de ${detail.client.displayName}`}
          columns={COLUMNS}
          rows={detail.portfolios}
          getRowId={(portfolio) => portfolio.portfolioId}
          emptyState={
            <EmptyState
              title="Aucun portefeuille"
              description="Ce client n'a pas encore ouvert de portefeuille."
            />
          }
        />
      )}
    </Modal>
  );
}
