import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatNumber } from "@/shared/i18n/format";
import { CardHint } from "@/shared/ui/CardHint";

import { ratio, returnPeriodText, worstCreditYear } from "../utils/analyses";
import { TermBubble } from "./TermBubble";

const EXPLANATION =
  "La PD est la probabilité qu'un emprunteur sain fasse défaut dans l'année. Celle de départ vient " +
  "du bilan publié (coût du risque ÷ taux de perte) ; le scénario y ajoute ses défauts. Le modèle " +
  "de Vasicek, celui de Bâle II, dit à quelle fréquence une année aussi mauvaise arrive et quelle " +
  "perte n'est dépassée qu'une année sur 1 000. Corrélation des entreprises de Bâle, sans " +
  "ajustement de maturité.";

/** Le risque de crédit du scénario (EXT-140, F-ST-22) : PD, pertes attendues, fréquence. */
export function CreditRiskPanel({ run }: { run: StressRunResponse }) {
  const names = new Map(run.banks.map((bank) => [bank.bankCode, bank.bankName]));
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center text-sm text-text-muted">
        PD et pertes attendues au pire du scénario, modèle de Vasicek.
        <CardHint title="Vasicek" text={EXPLANATION} />
      </p>
      <div
        className="relative overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Risque de crédit"
      >
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Risque de crédit de chaque banque sous le scénario</caption>
          <thead>
            <tr className="text-xs text-text-muted">
              <th scope="col" className="py-2 text-left font-normal">
                Banque
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                <span className="inline-flex items-center gap-1">
                  PD départ → pire
                  <TermBubble code="PD" label="PD" />
                </span>
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                Perte attendue
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                Une année aussi mauvaise
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                Perte 1 an sur 1 000
              </th>
            </tr>
          </thead>
          <tbody>
            {run.credit.map((risk) => {
              const worst = worstCreditYear(risk);
              return (
                <tr key={risk.bankCode} className="border-t border-border">
                  <th scope="row" className="min-w-40 py-2 pr-4 text-left font-normal text-text">
                    {names.get(risk.bankCode)}
                  </th>
                  <td className="py-2 text-right font-numeric whitespace-nowrap">
                    {ratio(risk.throughTheCyclePd, 2)} → {ratio(worst.probabilityOfDefault, 2)}
                  </td>
                  <td className="py-2 text-right font-numeric whitespace-nowrap">
                    {formatNumber(worst.expectedLoss, 0)} MDT
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {returnPeriodText(worst.returnPeriodYears)}
                  </td>
                  <td className="py-2 text-right font-numeric whitespace-nowrap">
                    {formatNumber(risk.regulatoryQuantileLoss, 0)} MDT
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
