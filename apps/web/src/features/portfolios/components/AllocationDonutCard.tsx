import { PieChart } from "lucide-react";

import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DonutChart } from "@/shared/ui/charts/DonutChart";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePortfolioAllocation } from "../hooks/usePortfolios";
import { allocationCurrencyLabel, allocationSlicesOf } from "../utils/allocation-donut";
import { AllocationBars } from "./AllocationBars";

/** Assez grand pour écrire la valeur totale au centre (« 100 358,29 USD »). */
// 180 px au plus (EXT-242, B.4) : les chiffres clés, la courbe et le haut des positions tiennent
// dans le premier écran
const DONUT_SIZE = 180;

/**
 * Répartition d'un portefeuille par classe d'actifs (EXT-228, UI-03) : un anneau, la valeur totale
 * au centre, le montant et la part de chaque classe dans la légende, liquidités comprises. Les
 * parts sont celles du serveur : elles redonnent la valeur totale (test `allocation-donut`). Puis
 * l'exposition par devise.
 */
export function AllocationDonutCard({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const { allocation, isLoading, error, retry } = usePortfolioAllocation(portfolioId);
  const slices = allocation === null ? [] : allocationSlicesOf(allocation, currency);
  return (
    <Card
      title="Répartition"
      icon={<PieChart size={18} />}
      description="Valeur de chaque classe d'actifs au dernier cours, convertie dans la devise du portefeuille ; les liquidités comptent comme une classe."
    >
      {isLoading && <Skeleton className="h-64 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {allocation !== null && slices.length === 0 && (
        <EmptyState
          title="Portefeuille vide"
          description="Ni liquidités ni positions : rien à répartir."
        />
      )}
      {allocation !== null && slices.length > 0 && (
        <div className="flex flex-col gap-3">
          <DonutChart
            label={`Répartition par classe d'actifs, en ${currency}`}
            slices={slices}
            totalText={formatAmount(allocation.totalValue, currency)}
            totalLabel="Valeur totale"
            size={DONUT_SIZE}
          />
          {/* L'exposition par devise : la même valeur totale, vue autrement ; une seule devise
              n'apprend rien (100 %) */}
          {allocation.byCurrency.length > 1 && (
            <AllocationBars
              title="Par devise"
              slices={allocation.byCurrency}
              currency={currency}
              labelOf={allocationCurrencyLabel}
              isCash={() => false}
            />
          )}
          {!allocation.isValuationComplete && (
            <p className="text-xs text-text-muted">
              Valeur estimée : un cours ou un taux manque, la position concernée compte pour ce
              qu'elle a coûté.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
