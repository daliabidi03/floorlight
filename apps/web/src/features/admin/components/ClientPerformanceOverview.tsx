import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type { ClientOverviewResponse } from "@/shared/lib/api/generated/core-api";
import { KpiCard } from "@/shared/ui/KpiCard";

const COUNT_DIGITS = 0;

/** Part des clients qui ont un portefeuille, sans signe : ce n'est pas une variation. */
function shareOf(part: number, whole: number): string {
  return whole === 0 ? "" : ` (${formatRate(part / whole, 0)})`;
}

/** Les clients retenus en quatre nombres : combien, en gain, en perte, rendement médian (ADM-09). */
export function ClientPerformanceOverview({ overview }: { overview: ClientOverviewResponse }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Clients" value={formatNumber(overview.clients, COUNT_DIGITS)} />
      <KpiCard
        label="En gain"
        value={`${formatNumber(overview.inProfit, COUNT_DIGITS)}${shareOf(overview.inProfit, overview.withPortfolio)}`}
      />
      <KpiCard
        label="En perte"
        value={`${formatNumber(overview.inLoss, COUNT_DIGITS)}${shareOf(overview.inLoss, overview.withPortfolio)}`}
      />
      <KpiCard
        label="Rendement médian"
        value={overview.medianReturn === null ? "—" : formatPercent(overview.medianReturn, 2)}
      />
    </div>
  );
}
