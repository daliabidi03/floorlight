import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";

import { useStructuredProduct } from "../hooks/useStructuredProduct";
import { StructuredProductForm } from "./StructuredProductForm";
import { StructuredProductResult } from "./StructuredProductResult";

/**
 * Les produits structurés simples (EXT-145) : capital garanti et reverse convertible, valorisés par
 * Black-Scholes sur le vrai cours d'une action, décomposés en obligation et options.
 */
export function StructuredProductsTab() {
  const valuation = useStructuredProduct();
  return (
    <div className="flex flex-col gap-6">
      <Notice tone="info" title="Simulation éducative — pas un conseil en investissement" />
      <StructuredProductForm isValuing={valuation.isValuing} onValue={valuation.value} />
      <p role="status" className="min-h-5 text-sm text-text-muted">
        {valuation.isValuing ? "Calcul en cours…" : ""}
      </p>
      {valuation.problem !== null && <ErrorState message={valuation.problem.detail} />}
      {valuation.result !== null && <StructuredProductResult result={valuation.result} />}
    </div>
  );
}
