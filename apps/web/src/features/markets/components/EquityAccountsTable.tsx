import type { EquityFundamentalsResponse } from "@/shared/lib/api/generated/market-engine";
import { formatPercent } from "@/shared/i18n/format";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import { dividendBasisLabel, formatAccountAmount, METRIC_LABELS } from "../utils/fundamentals";

const CELL = "px-4 py-2 text-right font-numeric text-text";
const HEADER = "border-b border-border bg-surface-2 px-4 py-2 font-medium text-text-muted";

/**
 * Comptes du dernier exercice et du précédent (ANA-02) : un chiffre par ligne, avec sa bulle
 * « C'est quoi ? » et sa croissance sur un an quand elle se lit (flux de l'exercice).
 */
export function EquityAccountsTable({ equity }: { equity: EquityFundamentalsResponse }) {
  const year = equity.fiscalYear;
  const caption = `Comptes de l'exercice ${String(year)} et de ${String(year - 1)}`;
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="relative overflow-x-auto rounded-card border border-border"
    >
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${HEADER} text-left`}>
              Indicateur
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              {year}
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              {year - 1}
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              <TermLabel label="Sur un an" code="annual-growth" />
            </th>
          </tr>
        </thead>
        <tbody>
          {equity.figures.map((figure) => {
            const { label, glossaryCode } = METRIC_LABELS[figure.metric];
            return (
              <tr key={figure.metric} className="border-b border-border last:border-b-0">
                <th scope="row" className="px-4 py-2 text-left font-normal text-text">
                  <span className="inline-flex items-center gap-1">
                    {label}
                    <InfoBubble code={glossaryCode} label={label} />
                  </span>
                  {figure.dividendBasis !== null && (
                    <span className="block text-xs text-text-muted">
                      {dividendBasisLabel(figure.dividendBasis, year)}
                    </span>
                  )}
                </th>
                <td className={CELL}>
                  {formatAccountAmount(figure.metric, figure.value, figure.currency)}
                </td>
                <td className={CELL}>
                  {figure.previousValue === null
                    ? "—"
                    : formatAccountAmount(figure.metric, figure.previousValue, figure.currency)}
                </td>
                <td className={CELL}>
                  {figure.growth === null ? "—" : formatPercent(Number(figure.growth))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
