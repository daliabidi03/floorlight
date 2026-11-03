import { type CurrencyCode, formatMoney, formatNumber } from "@/shared/i18n/format";
import type {
  ScenarioRunResponse,
  ScenarioTradeResponse,
} from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

/** Chaque ordre exécuté, avec ses frais ; une part non exécutée (volume du jour) est dite. */
export function TradesCard({ run }: { run: ScenarioRunResponse }) {
  const currency = run.scenario.currency as CurrencyCode;
  const nameOf = (code: string) =>
    run.scenario.assets.find((item) => item.code === code)?.name ?? code;
  const describe = (trade: ScenarioTradeResponse) => {
    const verb = trade.side === "BUY" ? "Achat" : "Vente";
    const done = `${verb} de ${formatNumber(Number(trade.quantity), 0)} ${nameOf(trade.asset)}`;
    return trade.quantity === trade.requested
      ? done
      : `${done} (sur ${formatNumber(Number(trade.requested), 0)} demandées)`;
  };
  return (
    <Card title="Vos exécutions" headingLevel={2}>
      <DataTable<ScenarioTradeResponse>
        caption="Ordres exécutés pendant la partie"
        rows={run.trades}
        getRowId={(trade) => `${String(trade.session)}-${trade.asset}-${trade.side}`}
        csvFileName={`scenario-${run.scenario.code}-executions.csv`}
        emptyState={
          <EmptyState
            title="Aucune exécution"
            description="Vos ordres s'exécutent à l'ouverture de la séance qui suit leur saisie."
          />
        }
        columns={[
          {
            key: "session",
            header: "Séance",
            render: (trade) => String(trade.session),
            sortValue: (trade) => trade.session,
            csvValue: (trade) => String(trade.session),
          },
          {
            key: "order",
            header: "Ordre",
            render: describe,
            sortValue: describe,
            csvValue: describe,
          },
          {
            key: "price",
            header: "Prix",
            isNumeric: true,
            render: (trade) => formatNumber(Number(trade.price), 2),
            sortValue: (trade) => Number(trade.price),
            csvValue: (trade) => csvDecimal(trade.price),
          },
          {
            key: "costs",
            header: "Frais, fourchette et impact",
            isNumeric: true,
            render: (trade) => formatMoney(trade.totalCost, currency),
            sortValue: (trade) => Number(trade.totalCost),
            csvValue: (trade) => csvDecimal(trade.totalCost),
          },
        ]}
      />
    </Card>
  );
}
