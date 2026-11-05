import { Link } from "react-router";

import { formatNumber, formatPercent } from "@/shared/i18n/format";
import type { ShowcaseStrategyResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import type { Provenance } from "@/shared/lib/provenance";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { SourceHint } from "@/shared/ui/SourceHint";
import { TermLabel } from "@/shared/ui/TermLabel";

/** Les courbes sont en base 100 (F-STR-04) : la ligne pointillée marque le capital de départ. */
const BASE = 100;
const NUMBER_CELL = "py-3 pl-6 text-right font-numeric whitespace-nowrap";

interface StrategyShowcaseTableProps {
  strategies: ShowcaseStrategyResponse[];
  /** La ligne dont le rendement est écrit en grand à côté du tableau. */
  bestId: string;
  provenance: Provenance;
}

/**
 * Les stratégies de la vitrine en tableau (passe de design 3) : une ligne par stratégie, les mêmes
 * colonnes alignées d'une ligne à l'autre et nommées une seule fois. Sur mobile, le nom et le
 * rendement suffisent ; les autres mesures apparaissent quand la largeur le permet.
 */
export function StrategyShowcaseTable({
  strategies,
  bestId,
  provenance,
}: StrategyShowcaseTableProps) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Stratégies de la bibliothèque et leur backtest</caption>
        <thead>
          <tr className="border-b border-border whitespace-nowrap text-text-muted">
            <th scope="col" className="py-3 pr-4 text-left font-medium">
              Stratégie
            </th>
            <th scope="col" className="hidden py-3 pl-6 text-left font-medium lg:table-cell">
              <TermLabel label="Backtest" code="backtest" />
            </th>
            <th scope="col" className="py-3 pl-6 text-right font-medium">
              Rendement
            </th>
            <th scope="col" className="hidden py-3 pl-6 text-right font-medium sm:table-cell">
              <TermLabel label="Sharpe" code="sharpe-ratio" />
            </th>
            <th scope="col" className="hidden py-3 pl-6 text-right font-medium sm:table-cell">
              <TermLabel label="Baisse max." code="max-drawdown" />
            </th>
            <th scope="col" className="hidden py-3 pl-6 text-right font-medium lg:table-cell">
              Transactions
            </th>
          </tr>
        </thead>
        <tbody>
          {strategies.map((strategy) => (
            <tr
              key={strategy.templateId}
              className={classNames(
                "border-b border-border last:border-0",
                strategy.templateId === bestId && "bg-[var(--section-tint-1)]",
              )}
            >
              <th scope="row" className="w-full max-w-0 py-3 pr-4 text-left font-normal">
                <Link to="/strategies" className="font-medium text-text hover:text-accent-text">
                  {strategy.name}
                </Link>
                {/* Deux lignes au plus ; sur un téléphone, le nom et le rendement suffisent */}
                <span className="mt-0.5 line-clamp-2 text-text-muted max-sm:hidden">
                  {strategy.description}
                </span>
              </th>
              <td className="hidden w-32 py-3 pl-6 lg:table-cell">
                <Sparkline
                  values={strategy.points.map((point) => point.value)}
                  trend={trendOf(strategy.totalReturn)}
                  width={112}
                  height={28}
                  reference={BASE}
                />
              </td>
              <td className={NUMBER_CELL}>
                <SourceHint provenance={provenance} label={`Rendement : ${strategy.name}`}>
                  <ChangeValue ratio={strategy.totalReturn} className="justify-end" />
                </SourceHint>
              </td>
              <td className={`hidden sm:table-cell ${NUMBER_CELL}`}>
                {strategy.sharpeRatio === null ? "—" : formatNumber(strategy.sharpeRatio, 2)}
              </td>
              <td className={`hidden sm:table-cell ${NUMBER_CELL}`}>
                {formatPercent(-strategy.maxDrawdown, 1)}
              </td>
              <td className={`hidden lg:table-cell ${NUMBER_CELL}`}>{strategy.tradeCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
