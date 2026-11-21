import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type { AllocationResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { usePortfolioAllocation } from "../hooks/usePortfolios";
import { allocationClassLabel, allocationCurrencyLabel, CASH } from "../utils/allocation-donut";
import { rayColorOf } from "../utils/asset-class-rays";
import { AllocationBars } from "./AllocationBars";

/** Phrase « À retenir » : la part des liquidités et la plus grosse part investie. */
function summarize(allocation: AllocationResponse): string {
  const cash = allocation.byAssetClass.find((slice) => slice.key === CASH);
  const invested = allocation.byAssetClass.filter((slice) => slice.key !== CASH);
  const largest = invested[0];
  if (largest === undefined) {
    return "tout est en liquidités : rien n'est encore exposé aux marchés.";
  }
  const cashPart =
    cash === undefined ? "aucune liquidité" : `${formatRate(cash.share, 1)} en liquidités`;
  const currencies = allocation.byCurrency.length;
  return `${cashPart} ; la plus grosse part investie : ${allocationClassLabel(largest.key).toLowerCase()} (${formatRate(largest.share, 1)}) ; ${String(currencies)} devise${currencies > 1 ? "s" : ""} au total.`;
}

/** Répartition du portefeuille par classe d'actifs et par devise (UI-03), liquidités comprises. */
export function AllocationCard({
  portfolioId,
  currency,
  title = "Répartition",
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
  /** Au tableau de bord, la question à laquelle la carte répond. */
  title?: string;
}) {
  const { allocation, isLoading, error, retry } = usePortfolioAllocation(portfolioId);
  return (
    <Card
      title={title}
      description="Valeur de chaque part au dernier cours, convertie dans la devise du portefeuille."
    >
      {isLoading && <Skeleton className="h-40 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {allocation !== null && (
        <>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <AllocationBars
              title="Par classe d'actifs"
              slices={allocation.byAssetClass}
              currency={currency}
              labelOf={allocationClassLabel}
              isCash={(key) => key === CASH}
              colorOf={rayColorOf}
            />
            <AllocationBars
              title="Par devise"
              slices={allocation.byCurrency}
              currency={currency}
              labelOf={allocationCurrencyLabel}
              isCash={() => false}
            />
          </div>
          {!allocation.isValuationComplete && (
            <p className="mt-3 text-xs text-text-muted">
              Valeur estimée : un cours ou un taux manque, la position concernée compte pour ce
              qu'elle a coûté.
            </p>
          )}
          <TakeawayLine>{summarize(allocation)}</TakeawayLine>
        </>
      )}
    </Card>
  );
}
