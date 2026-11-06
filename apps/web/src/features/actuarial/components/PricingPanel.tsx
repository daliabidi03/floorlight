import { Calculator } from "lucide-react";

import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePricingModels, usePricingVariables, useStartPricing } from "../hooks/usePricing";
import { useProducts } from "../hooks/useProducts";
import { priceableProducts } from "../utils/margin-text";
import { ALGORITHM_OPTIONS } from "../utils/pricing-text";
import { PremiumCalculator } from "./PremiumCalculator";
import { PricingComparison } from "./PricingComparison";
import { TrainingCard } from "./TrainingCard";

/** Tarifer (ACT-01) : entraîner, comparer aux autres tarifs, calculer une prime expliquée. */
export function PricingPanel() {
  const { variables, problem, retry } = usePricingVariables();
  const pricing = usePricingModels();
  const starting = useStartPricing();
  const { products } = useProducts();
  const shownProblem = problem ?? pricing.problem;
  return (
    <div className="flex flex-col gap-6">
      {variables !== null && (
        <TrainingCard
          title="Entraîner un tarif"
          description="Appris sur 80 % des contrats, jugé sur les 20 % mis de côté, face à une prime unique."
          nameLabel="Nom du tarif"
          submitLabel="Entraîner le tarif"
          doneTitle="Tarif entraîné"
          algorithms={ALGORITHM_OPTIONS}
          variables={variables}
          starting={starting}
        />
      )}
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
        (priceableProducts(products).length > 0 ? (
          <PremiumCalculator models={pricing.models} products={products} variables={variables} />
        ) : (
          <Card title="Calculer une prime">
            <EmptyState
              title="Aucun produit à tarifer"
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
