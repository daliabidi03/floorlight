import { type CurrencyCode, formatMoney, formatNumber } from "@/shared/i18n/format";
import type {
  OptionStrategyEvaluationResponse,
  PayoffPointResponse,
} from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { payoffTakeaway } from "../utils/option-text";

const MATURITY_LABEL = "À l'échéance";
const TODAY_LABEL = "Si le cours bougeait aujourd'hui";

/**
 * Diagramme de gain et de perte (FOR-04) : le gain de toute la position selon le cours de l'action,
 * à l'échéance (droites qui cassent aux prix d'exercice) et tout de suite (courbe de Black-Scholes,
 * nulle au cours du jour). Le tableau des points s'exporte en CSV.
 */
export function OptionPayoffCard({ result }: { result: OptionStrategyEvaluationResponse }) {
  const currency = result.currency as CurrencyCode;
  const money = (value: number) => formatMoney(value, currency);
  return (
    <ChartCard
      isContent
      title="Gain ou perte selon le cours de l'action"
      subtitle={`En ${result.currency}, pour ${formatNumber(result.quantity, 0)} actions, primes comprises`}
      takeaway={payoffTakeaway(result, currency)}
      dataTable={
        <DataTable
          caption="Gain ou perte de la position pour chaque cours de l'action"
          rows={result.curve}
          getRowId={(point) => String(point.price)}
          csvFileName={`options-${result.symbol}-gain-perte.csv`}
          emptyState={<EmptyState title="Aucun point" description="La courbe est vide." />}
          columns={[
            {
              key: "price",
              header: "Cours de l'action",
              isNumeric: true,
              render: (point: PayoffPointResponse) => money(point.price),
              sortValue: (point: PayoffPointResponse) => point.price,
              csvValue: (point: PayoffPointResponse) => csvDecimal(point.price),
            },
            {
              key: "atExpiry",
              header: MATURITY_LABEL,
              isNumeric: true,
              render: (point: PayoffPointResponse) => money(point.atExpiry),
              sortValue: (point: PayoffPointResponse) => point.atExpiry,
              csvValue: (point: PayoffPointResponse) => csvDecimal(point.atExpiry),
            },
            {
              key: "today",
              header: TODAY_LABEL,
              isNumeric: true,
              render: (point: PayoffPointResponse) => money(point.today),
              sortValue: (point: PayoffPointResponse) => point.today,
              csvValue: (point: PayoffPointResponse) => csvDecimal(point.today),
            },
          ]}
        />
      }
    >
      <LineChart
        label="Gain ou perte de la position selon le cours de l'action"
        dates={result.curve.map((point) => String(point.price))}
        series={[
          {
            key: "expiry",
            label: MATURITY_LABEL,
            values: result.curve.map((point) => point.atExpiry),
          },
          { key: "today", label: TODAY_LABEL, values: result.curve.map((point) => point.today) },
        ]}
        formatValue={money}
        formatAxisValue={(value) => formatNumber(value, 0)}
        formatAxisDate={(price) => formatNumber(Number(price), 0)}
        formatDate={(price) => `Cours de l'action : ${money(Number(price))}`}
        keyboardHint="Flèches gauche et droite : cours précédent ou suivant."
      />
    </ChartCard>
  );
}
