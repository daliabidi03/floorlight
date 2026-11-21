import { PieChart } from "lucide-react";

import { formatRate } from "@/shared/i18n/format";
import type { BankResultResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DonutChart } from "@/shared/ui/charts/DonutChart";
import { DataBadge } from "@/shared/ui/DataBadge";

import { millionsIn } from "../../utils/bank-format";
import { lossBreakdown } from "../../utils/terminal";

const SHARE_DIGITS = 1;
/** Une couleur par canal, toujours la même (la couleur suit le canal, jamais son rang). */
const CHANNEL_COLORS: Record<string, number> = { CREDIT: 0, MARKET: 1, MARGIN: 3, REVENUE: 4 };

/**
 * « Pertes par canal » (EXT-220) : les canaux en perte dans un anneau, leur total au centre, et
 * pour chacun son montant et sa part : les parts font 100 % et les montants redonnent le total.
 * Un canal qui rapporte (une marge qui s'élargit) n'est pas une part de l'anneau : il est écrit
 * dessous, avec la perte nette, qui est la baisse des fonds propres (« Pertes cumulées »).
 */
export function LossChannelsDonut({ bank }: { bank: BankResultResponse }) {
  const breakdown = lossBreakdown(bank);
  const money = (amount: number) => millionsIn(amount, bank.currency);
  return (
    <Card
      headingLevel={2}
      title="Pertes par canal"
      icon={<PieChart size={18} />}
      className="flex h-full flex-col"
      description={`${bank.bankName} : pertes cumulées sur la période, par canal (F-ST-18). Les parts se calculent sur les canaux en perte et font 100 %.`}
    >
      {breakdown.gross <= 0 ? (
        <p className="text-sm text-text-muted">Ce scénario ne cause aucune perte à cette banque.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <DonutChart
            label={`Pertes par canal de ${bank.bankName}`}
            totalText={money(breakdown.gross)}
            totalLabel="Pertes"
            slices={breakdown.slices.map((slice) => ({
              key: slice.code,
              label: slice.label,
              value: slice.amount,
              valueText: money(slice.amount),
              shareText: formatRate(slice.share, SHARE_DIGITS),
              colorRank: CHANNEL_COLORS[slice.code] ?? 5,
            }))}
          />
          {breakdown.offsets.length > 0 && (
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t border-border pt-2 text-sm">
              {breakdown.offsets.map((offset) => (
                <div key={offset.code} className="contents">
                  <dt className="text-text-muted">{offset.label} : gain</dt>
                  <dd className="text-right font-numeric text-gain-text">
                    −{money(-offset.amount)}
                  </dd>
                </div>
              ))}
              <dt className="text-text">Perte nette</dt>
              <dd className="text-right font-numeric text-text">{money(breakdown.net)}</dd>
            </dl>
          )}
        </div>
      )}
      {/* Un résultat de scénario : « Simulé » (règle d'or 6), au pied de la case */}
      <div className="mt-auto flex justify-end pt-3">
        <DataBadge kind="simulated" />
      </div>
    </Card>
  );
}
