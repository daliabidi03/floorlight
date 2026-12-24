import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";

import { useStructuredProduct } from "../hooks/useStructuredProduct";
import { StructuredProductForm } from "./StructuredProductForm";
import { StructuredProductResult } from "./StructuredProductResult";

/**
 * Les produits structurés simples (EXT-145) : capital garanti et reverse convertible, valorisés par
 * Black-Scholes sur le vrai cours d'une action, décomposés en obligation et options. Paramètres à
 * gauche, résultat et vrai résultat des contrôles du serveur à droite (EXT-235).
 */
export function StructuredProductsTab() {
  const valuation = useStructuredProduct();
  return (
    // Paramètres à gauche, résultat à droite (EXT-235) ; empilés sous 1 280 px
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
      <div className="flex min-w-0 flex-col gap-6 xl:col-span-5">
        <Card isPanel title="Paramètres du produit" headingLevel={2}>
          <StructuredProductForm isValuing={valuation.isValuing} onValue={valuation.value} />
        </Card>
        <p className="text-xs text-text-muted">
          Simulation éducative — pas un conseil en investissement
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-6 xl:col-span-7">
        <p role="status" className="text-sm text-text-muted empty:hidden">
          {valuation.isValuing ? "Calcul en cours…" : ""}
        </p>
        {valuation.problem !== null && <ErrorState message={valuation.problem.detail} />}
        {valuation.result !== null && (
          // Le vrai résultat des contrôles : le serveur a accepté les paramètres et valorisé
          <Notice tone="success" title="Paramètres validés par le serveur">
            Valorisé par Black-Scholes sur le cours de {valuation.result.symbol}.
          </Notice>
        )}
        {valuation.result !== null && <StructuredProductResult result={valuation.result} />}
        {valuation.result === null && valuation.problem === null && !valuation.isValuing && (
          <EmptyState
            isCompact
            title="Aucun produit valorisé"
            description="Choisissez un produit et son sous-jacent, puis valorisez-le."
          />
        )}
      </div>
    </div>
  );
}
