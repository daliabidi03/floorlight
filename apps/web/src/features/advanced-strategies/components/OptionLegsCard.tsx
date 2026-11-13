import { type CurrencyCode, formatMoney, formatNumber } from "@/shared/i18n/format";
import type {
  GreeksResponse,
  OptionStrategyEvaluationResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { TermLabel } from "@/shared/ui/TermLabel";

import { deltaHedgeText, legLabel } from "../utils/option-text";

const GREEK_COLUMNS: { key: keyof GreeksResponse; label: string; digits: number }[] = [
  { key: "delta", label: "Delta", digits: 3 },
  { key: "gamma", label: "Gamma", digits: 4 },
  { key: "vega", label: "Vega", digits: 3 },
  { key: "theta", label: "Theta", digits: 4 },
  { key: "rho", label: "Rho", digits: 3 },
];

function GreekCells({ greeks, scale }: { greeks: GreeksResponse; scale: "unit" | "position" }) {
  return GREEK_COLUMNS.map((column) => (
    <td key={column.key} className="px-3 py-2 text-right font-numeric">
      {formatNumber(greeks[column.key], scale === "unit" ? column.digits : 2)}
    </td>
  ));
}

/**
 * Les jambes de la stratégie au prix de Black-Scholes, avec leurs sensibilités (les « grecques »),
 * puis celles de toute la position et la couverture en delta qui la rendrait neutre à un petit
 * mouvement de l'action.
 */
export function OptionLegsCard({ result }: { result: OptionStrategyEvaluationResponse }) {
  const currency = result.currency as CurrencyCode;
  return (
    <Card
      isContent
      title="Jambes et sensibilités"
      description="Prime de Black-Scholes par action ; sensibilités par action, puis pour toute la position. Vega et rho : pour +1 point ; theta : par jour."
      headingLevel={3}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">
            Prime et sensibilités de chaque jambe, puis de la position
          </caption>
          <thead>
            <tr className="border-b border-border text-left text-text-muted">
              <th scope="col" className="px-3 py-2 font-medium">
                Jambe
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Prime ou cours
              </th>
              {GREEK_COLUMNS.map((column, index) => (
                <th key={column.key} scope="col" className="px-3 py-2 text-right font-medium">
                  {index === 0 ? (
                    <TermLabel label={column.label} code="option-greeks" />
                  ) : (
                    column.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.legs.map((leg) => (
              <tr
                key={`${leg.kind}-${leg.side}-${String(leg.strike)}`}
                className="border-b border-border"
              >
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  {legLabel(leg, currency)}
                </th>
                <td className="px-3 py-2 text-right font-numeric">
                  {formatMoney(leg.price, currency, 4)}
                </td>
                <GreekCells greeks={leg.greeks} scale="unit" />
              </tr>
            ))}
            <tr className="font-medium">
              <th scope="row" className="px-3 py-2 text-left">
                Position, {formatNumber(result.quantity, 0)} actions
              </th>
              <td className="px-3 py-2 text-right font-numeric">
                {formatMoney(result.setupCost, currency)}
              </td>
              <GreekCells greeks={result.greeks} scale="position" />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm">
        <TermLabel label="Couverture en delta" code="delta-hedging" /> :{" "}
        {deltaHedgeText(result.deltaHedgeShares)}
      </p>
    </Card>
  );
}
