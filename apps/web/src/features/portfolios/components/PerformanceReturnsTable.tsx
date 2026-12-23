import type { PortfolioPerformanceResponse } from "@/shared/lib/api/generated/core-api";
import { TermLabel } from "@/shared/ui/TermLabel";

import { PERIOD_LABELS, shownReturns, signedRate } from "../utils/performance-curve";

/** Le rendement du portefeuille et de son indice, période par période (UI-05). */
export function PerformanceReturnsTable({
  performance,
}: {
  performance: PortfolioPerformanceResponse;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Rendement du portefeuille et de l'indice par période</caption>
        <thead>
          <tr className="text-left text-text-muted">
            <th scope="col" className="p-2 font-medium">
              <TermLabel label="Période" code="period-return" />
            </th>
            <th scope="col" className="p-2 text-right font-medium">
              Portefeuille
            </th>
            <th scope="col" className="p-2 text-right font-medium">
              <TermLabel label={performance.benchmark.name} code="benchmark-index" />
            </th>
          </tr>
        </thead>
        <tbody>
          {shownReturns(performance.returns).map((result) => (
            <tr key={result.period} className="border-t border-border">
              <th scope="row" className="p-2 text-left font-normal">
                {PERIOD_LABELS[result.period]}
              </th>
              <td className="p-2 text-right font-numeric">{signedRate(result.portfolioReturn)}</td>
              <td className="p-2 text-right font-numeric">
                {/* Sans clôture de l'indice aujourd'hui, pas de 0,00 % trompeur (AUD-23) */}
                {result.benchmarkReturn === null
                  ? result.period === "ONE_DAY"
                    ? "pas encore de cours"
                    : "—"
                  : signedRate(result.benchmarkReturn)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
