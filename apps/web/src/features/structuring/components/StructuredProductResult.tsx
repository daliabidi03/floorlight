import { OptionInputsCard } from "@/features/advanced-strategies/components/OptionInputsCard";
import {
  type CurrencyCode,
  formatMoney,
  formatNumber,
  formatRate,
  formatPercent,
} from "@/shared/i18n/format";
import type { StructuredValuationResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { KpiCard } from "@/shared/ui/KpiCard";
import { StepChain } from "@/shared/ui/StepChain";

/** Les étapes de la décomposition, chiffrées : obligation, puis options, puis ce qu'il en sort. */
function stepsOf(result: StructuredValuationResponse) {
  const currency = result.currency as CurrencyCode;
  const money = (value: number) => formatMoney(value, currency);
  const optionsValue = result.optionPrice * result.optionsCount;
  const bond = {
    title: "Obligation zéro-coupon",
    text: `${money(result.notional)} rendus dans ${formatNumber(result.days, 0)} jours valent aujourd'hui ${money(result.bondPrice)}.`,
  };
  if (result.kind === "CAPITAL_PROTECTED") {
    return [
      bond,
      {
        title: "Budget d'options",
        text: `${money(result.notional)} - ${money(result.bondPrice)} - marge ${money(result.issuerMargin)} = ${money(result.notional - result.bondPrice - result.issuerMargin)}.`,
      },
      {
        title: "Calls achetés",
        text: `${formatNumber(result.optionsCount, 2)} calls à la monnaie à ${money(result.optionPrice)} = ${money(optionsValue)}.`,
      },
      {
        title: "Participation",
        text: `${formatRate(result.participation ?? 0, 1)} de la hausse, capital rendu même en baisse.`,
      },
    ];
  }
  return [
    bond,
    {
      title: "Put vendu",
      text: `${formatNumber(result.optionsCount, 2)} puts à la monnaie à ${money(result.optionPrice)} : prime de ${money(optionsValue)}.`,
    },
    {
      title: "Marge de l'émetteur",
      text: `${money(result.issuerMargin)} gardés sur la prime et les intérêts.`,
    },
    {
      title: "Coupon",
      text: `(nominal + prime - marge) x e^(rT) - nominal = ${money(result.coupon ?? 0)}, payé dans tous les cas.`,
    },
  ];
}

/**
 * Un produit structuré décomposé pas à pas (EXT-145, F-OPT-05 et F-OPT-06) : le chiffre clé, ce
 * qu'il rend à l'échéance (courbe et tableau) avec les hypothèses juste dessous, puis les étapes de
 * l'obligation et des options.
 */
export function StructuredProductResult({ result }: { result: StructuredValuationResponse }) {
  const currency = result.currency as CurrencyCode;
  const isProtected = result.kind === "CAPITAL_PROTECTED";
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label={isProtected ? "Participation à la hausse" : "Coupon"}
          value={
            isProtected
              ? formatRate(result.participation ?? 0, 1)
              : formatMoney(result.coupon ?? 0, currency)
          }
        />
        <KpiCard label="Obligation aujourd'hui" value={formatMoney(result.bondPrice, currency)} />
        <KpiCard
          label={isProtected ? "Prix d'un call" : "Prix d'un put"}
          value={formatMoney(result.optionPrice, currency)}
        />
      </div>
      <Card isPanel title="À l'échéance" headingLevel={3}>
        <div className="mb-4">
          <LineChart
            label="Ce que rend le produit selon le sous-jacent, face à l'action seule"
            dates={result.payoff.map((point) => String(point.move))}
            series={[
              {
                key: "product",
                label: "Le produit",
                values: result.payoff.map((point) => point.product),
              },
              {
                key: "underlying",
                label: "L'action seule",
                values: result.payoff.map((point) => point.underlying),
              },
            ]}
            formatValue={(value) => formatMoney(value, currency)}
            formatAxisValue={(value) => formatNumber(value, 0)}
            formatAxisDate={(move) => formatPercent(Number(move), 0)}
            formatDate={(move) => `Sous-jacent : ${formatPercent(Number(move), 0)}`}
            keyboardHint="Flèches gauche et droite : évolution précédente ou suivante."
            height={200}
          />
        </div>
        <div
          className="relative overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Ce que rend le produit"
        >
          <table className="w-full min-w-[17rem] text-sm">
            <caption className="sr-only">
              Ce que rend le produit à l&apos;échéance, comparé au nominal placé dans l&apos;action
            </caption>
            <thead>
              <tr className="text-left text-xs text-text-muted">
                <th scope="col" className="py-2 font-normal">
                  Sous-jacent
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">
                  Le produit rend
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  L&apos;action seule
                </th>
              </tr>
            </thead>
            <tbody>
              {result.payoff.map((point) => (
                <tr key={point.move} className="border-t border-border">
                  <th scope="row" className="py-2 text-left font-numeric font-normal text-text">
                    {point.move === 0 ? "Inchangé" : formatPercent(point.move, 0)}
                  </th>
                  <td className="py-2 pr-4 text-right font-numeric whitespace-nowrap text-text">
                    {formatMoney(point.product, currency)}
                  </td>
                  <td className="py-2 text-right font-numeric whitespace-nowrap text-text-muted">
                    {formatMoney(point.underlying, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <OptionInputsCard result={result} />
      <Card isPanel title={`${result.name} : la décomposition`} headingLevel={3}>
        <StepChain label="Décomposition du produit" steps={stepsOf(result)} />
      </Card>
    </div>
  );
}
