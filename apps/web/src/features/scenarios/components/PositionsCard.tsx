import { type CurrencyCode, formatMoney, formatNumber } from "@/shared/i18n/format";
import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";

/** Le portefeuille de la partie à la dernière clôture : chaque actif, puis les liquidités. */
export function PositionsCard({ run }: { run: ScenarioRunResponse }) {
  const currency = run.scenario.currency as CurrencyCode;
  const nameOf = (code: string) =>
    run.scenario.assets.find((item) => item.code === code)?.name ?? code;
  return (
    <Card
      isContent
      title="Votre portefeuille"
      description="À la dernière clôture ; cours de départ : 100."
      headingLevel={2}
    >
      {/* Un tableau qui défile sur téléphone se prend au clavier (axe, EXT-241 V-14) */}
      <div
        role="region"
        aria-label="Positions du portefeuille de la partie"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="w-full min-w-[28rem] text-sm">
          <caption className="sr-only">Positions du portefeuille de la partie</caption>
          <thead>
            <tr className="border-b border-border text-left text-text-muted">
              <th scope="col" className="px-3 py-2 font-medium">
                Actif
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Quantité
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Cours
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Valeur
              </th>
            </tr>
          </thead>
          <tbody>
            {run.positions.map((position) => (
              <tr key={position.asset} className="border-b border-border">
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  {nameOf(position.asset)}
                </th>
                <td className="px-3 py-2 text-right font-numeric">
                  {formatNumber(Number(position.quantity), 0)}
                </td>
                <td className="px-3 py-2 text-right font-numeric">
                  {formatNumber(Number(position.price), 2)}
                </td>
                <td className="px-3 py-2 text-right font-numeric">
                  {formatMoney(position.value, currency)}
                </td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="px-3 py-2 text-left font-normal">
                Liquidités
              </th>
              <td colSpan={2} />
              <td className="px-3 py-2 text-right font-numeric">
                {formatMoney(run.cash, currency)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}
