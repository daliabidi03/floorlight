import { Calculator } from "lucide-react";

import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePricingModels, usePricingVariables } from "../hooks/usePricing";
import { useProducts } from "../hooks/useProducts";
import { PremiumCalculator } from "./PremiumCalculator";
import { PricingComparison } from "./PricingComparison";
import { PricingTrainingCard } from "./PricingTrainingCard";

/** Tarifer (ACT-01) : entraîner, comparer aux autres tarifs, calculer une prime expliquée. */
export function PricingPanel() {
  const { variables, problem, retry } = usePricingVariables();
  const pricing = usePricingModels();
  const { products } = useProducts();
  const shownProblem = problem ?? pricing.problem;
  return (
    <div className="flex flex-col gap-6">
      {variables !== null && <PricingTrainingCard variables={variables} />}
      {pricing.models !== null && pricing.models.length === 0 && (
        <Card title="Mes tarifs">
          <EmptyState
            icon={<Calculator size={24} aria-hidden="true" />}
            title="Aucun tarif"
            description="Entraînez un premier tarif : il se comparera à une prime unique."
          />
        </Card>
      )}
      {pricing.models !== null && <PricingComparison models={pricing.models} />}
      {variables !== null &&
        pricing.models !== null &&
        pricing.models.length > 0 &&
        products !== null &&
        (products.some((product) => !product.isArchived) ? (
          <PremiumCalculator models={pricing.models} products={products} variables={variables} />
        ) : (
          <Card title="Calculer une prime">
            <EmptyState
              title="Aucun produit actif"
              description="Créez ou réactivez un produit automobile en euros dans l'onglet Produits."
            />
          </Card>
        ))}
      {shownProblem !== null && (
        <ErrorState
          message={shownProblem.detail}
          correlationId={shownProblem.correlationId}
          onRetry={() => {
            retry();
            pricing.retry();
          }}
        />
      )}
      {(variables === null || pricing.models === null) && shownProblem === null && (
        <Skeleton className="h-64 w-full" />
      )}
    </div>
  );
}
