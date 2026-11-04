import { usePortfolioAllocation } from "@/features/portfolios/hooks/usePortfolios";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatRate } from "@/shared/i18n/format";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { Skeleton } from "@/shared/ui/Skeleton";

const CASH = "CASH";
const RAY_TOKENS: Record<string, string> = {
  EQUITY: "--ray-equity",
  BOND: "--ray-bond",
  COMMODITY: "--ray-commodity",
  FOREX: "--ray-forex",
  CASH: "--ray-cash",
};

function labelOf(key: string): string {
  return key === CASH ? "Liquidités" : ASSET_CLASS_LABELS[key as AssetClass].plural;
}

/** Le portefeuille décomposé comme la lumière : une bande par classe d'actifs, à sa vraie part. */
export function PortfolioSpectrum({ portfolioId }: { portfolioId: string }) {
  const { allocation } = usePortfolioAllocation(portfolioId);
  if (allocation === null) {
    return <Skeleton className="h-16 w-full" />;
  }
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <figcaption className="text-sm text-text-muted">Le spectre du portefeuille</figcaption>
      <div aria-hidden="true" className="flex h-4 gap-0.5 overflow-hidden rounded-full">
        {allocation.byAssetClass.map((slice) => (
          <span
            key={slice.key}
            className="h-full"
            style={{
              width: `${String(Number(slice.share) * 100)}%`,
              minWidth: "3px",
              background: `var(${RAY_TOKENS[slice.key] ?? "--ray-cash"})`,
            }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {allocation.byAssetClass.map((slice) => (
          <li key={slice.key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ background: `var(${RAY_TOKENS[slice.key] ?? "--ray-cash"})` }}
            />
            <span className="text-text-muted">{labelOf(slice.key)}</span>
            <span className="font-numeric text-text">{formatRate(slice.share, 1)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
