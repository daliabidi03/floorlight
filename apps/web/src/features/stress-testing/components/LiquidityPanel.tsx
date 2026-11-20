import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { CardHint } from "@/shared/ui/CardHint";

import { ratio } from "../utils/analyses";
import { TermBubble } from "./TermBubble";

const EXPLANATION =
  "LCR : actifs liquides ÷ sorties de trésorerie à 30 jours, plancher de 100 % (Bâle III). La BCT " +
  "ne publie que le LCR du secteur (252,8 % en décembre 2025, rapport 2025, p. 57) : il sert de " +
  "départ au groupe conventionnel, puis suit les retraits de la chaîne. Aucun LCR n'est publié " +
  "pour les banques islamiques ni pour une banque fictive : rien n'est inventé. La Tunisie " +
  "n'applique pas le NSFR ; la BCT suit le ratio crédits / dépôts, cible de 120 % (circulaire " +
  "n° 2018-10).";

/** La liquidité sous stress (EXT-140, F-ST-24) : LCR et ratio crédits / dépôts. */
export function LiquidityPanel({ run }: { run: StressRunResponse }) {
  const names = new Map(run.banks.map((bank) => [bank.bankCode, bank.bankName]));
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center text-sm text-text-muted">
        LCR (plancher 100 %) et crédits / dépôts (cible BCT 120 %).
        <CardHint title="Liquidité" text={EXPLANATION} />
      </p>
      <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Liquidité">
        <table className="w-full min-w-[32rem] text-sm">
          <caption className="sr-only">Liquidité de chaque banque sous le scénario</caption>
          <thead>
            <tr className="text-xs text-text-muted">
              <th scope="col" className="py-2 text-left font-normal">
                Banque
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                <span className="inline-flex items-center gap-1">
                  LCR départ → plus bas
                  <TermBubble code="LCR" label="LCR" />
                </span>
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                Crédits / dépôts → plus haut
              </th>
            </tr>
          </thead>
          <tbody>
            {run.liquidity.map((item) => (
              <tr key={item.bankCode} className="border-t border-border">
                <th scope="row" className="min-w-40 py-2 pr-4 text-left font-normal text-text">
                  {names.get(item.bankCode)}
                </th>
                <td className="py-2 text-right font-numeric whitespace-nowrap">
                  {item.lcrStart === null || item.lowestLcr === null
                    ? "non publié"
                    : `${ratio(item.lcrStart)} → ${ratio(item.lowestLcr)}`}
                </td>
                <td className="py-2 text-right font-numeric whitespace-nowrap">
                  {ratio(item.loanToDepositStart)} → {ratio(item.highestLoanToDeposit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
