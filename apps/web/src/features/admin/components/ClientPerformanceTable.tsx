import { formatAmount } from "@/shared/i18n/currencies";
import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import type { ClientPerformanceResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { CLIENT_PERFORMANCE_PAGE_SIZE } from "../hooks/useClientPerformances";
import { STATUS_LABELS } from "./accountLabels";
import { SignedAmount } from "./SignedAmount";
import { SignedReturn } from "./SignedReturn";

const COUNT_DIGITS = 0;
const ACTIVE = "ACTIVE";

function clientCell(client: ClientPerformanceResponse) {
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="font-medium text-text">{client.displayName}</span>
      <span className="flex flex-wrap gap-1">
        {client.isDemo && <DataBadge kind="demo" />}
        {client.status !== ACTIVE && (
          <span className="text-xs text-text-muted">
            {STATUS_LABELS[client.status] ?? client.status}
          </span>
        )}
      </span>
    </span>
  );
}

function valueCell(client: ClientPerformanceResponse) {
  return (
    <span className="whitespace-nowrap font-numeric">
      {formatAmount(client.totalValueUsd, "USD")}
      {!client.isValuationComplete && (
        <span className="block text-xs text-text-muted">estimée</span>
      )}
    </span>
  );
}

/** Les clients d'une page, chacun avec ses performances en dollars (ADM-09, F-ADM-01). */
export function ClientPerformanceTable({
  clients,
  onShowPortfolios,
}: {
  clients: ClientPerformanceResponse[];
  onShowPortfolios: (client: ClientPerformanceResponse) => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const columns: DataTableColumn<ClientPerformanceResponse>[] = [
    {
      key: "client",
      header: "Client",
      render: clientCell,
      csvValue: (client) => client.displayName,
    },
    {
      key: "portfolios",
      header: "Portefeuilles",
      isNumeric: true,
      render: (client) => formatNumber(client.portfolioCount, COUNT_DIGITS),
      csvValue: (client) => String(client.portfolioCount),
    },
    {
      key: "value",
      header: "Valeur (USD)",
      isNumeric: true,
      render: valueCell,
      csvValue: (client) => client.totalValueUsd,
    },
    {
      key: "profit",
      header: "Gain (USD)",
      isNumeric: true,
      render: (client) => <SignedAmount amount={client.profitUsd} currency="USD" />,
      csvValue: (client) => client.profitUsd,
    },
    {
      key: "return",
      header: "Rendement",
      isNumeric: true,
      render: (client) => <SignedReturn ratio={client.returnRatio} />,
      csvValue: (client) => client.returnRatio ?? "",
    },
    {
      key: "orders",
      header: "Ordres (30 j)",
      isNumeric: true,
      render: (client) => formatNumber(client.recentOrders, COUNT_DIGITS),
      csvValue: (client) => String(client.recentOrders),
    },
    {
      key: "alerts",
      header: "Alertes ouvertes",
      isNumeric: true,
      render: (client) => formatNumber(client.openRiskAlerts, COUNT_DIGITS),
      csvValue: (client) => String(client.openRiskAlerts),
    },
    {
      key: "activity",
      header: "Dernière activité",
      render: (client) =>
        client.lastActivityAt === null ? (
          <span className="text-text-muted">Aucune</span>
        ) : (
          <span className="whitespace-nowrap">
            {formatDateTime(client.lastActivityAt, timezone)}
          </span>
        ),
      csvValue: (client) => client.lastActivityAt ?? "",
    },
    {
      key: "details",
      header: "Portefeuilles du client",
      render: (client) => (
        <Button
          variant="secondary"
          size="sm"
          // Le nom lu commence par le mot affiché (WCAG 2.5.3, « label in name »)
          aria-label={`Voir les portefeuilles de ${client.displayName}`}
          disabled={client.portfolioCount === 0}
          onClick={() => {
            onShowPortfolios(client);
          }}
        >
          Voir
        </Button>
      ),
    },
  ];
  return (
    <DataTable
      caption="Clients et leurs performances"
      columns={columns}
      rows={clients}
      getRowId={(client) => client.clientId}
      pageSize={CLIENT_PERFORMANCE_PAGE_SIZE}
      csvFileName="clients-performances.csv"
      emptyState={
        <EmptyState
          title="Aucun client ne correspond"
          description="Changez la recherche ou le choix des clients. Les clients de démonstration se créent avec « task seed:demo », en développement."
        />
      }
    />
  );
}
