import { Pencil, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { ArchiveButton } from "@/features/admin/components/ArchiveButton";
import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { formatRate } from "@/shared/i18n/format";
import type { ProductResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useProductChanges, useProducts } from "../hooks/useProducts";
import { limitText, moneyOf } from "../utils/product-text";
import { ProductEditorModal } from "./ProductEditorModal";

const LOADING_DIGITS = 1;

interface EditedProduct {
  product: ProductResponse | null;
}

/** Mes produits d'assurance (ACT-00) : les conditions que le reste du module réutilise. */
export function ProductsCard() {
  const { products, problem, retry } = useProducts();
  const changes = useProductChanges(() => undefined);
  const [edited, setEdited] = useState<EditedProduct | null>(null);
  return (
    <Card
      title="Mes produits"
      description="Un produit réunit sa branche, ses garanties, sa franchise, son plafond et ses chargements."
      actions={
        <Button
          size="sm"
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            setEdited({ product: null });
          }}
        >
          Créer un produit
        </Button>
      }
    >
      {changes.problem !== null && <ProblemNotice problem={changes.problem} />}
      {products !== null && (
        <DataTable<ProductResponse>
          caption="Mes produits d'assurance"
          rows={products}
          getRowId={(product) => product.id}
          hasCardsOnPhone
          emptyState={
            <EmptyState
              icon={<ShieldCheck size={24} aria-hidden="true" />}
              title="Aucun produit"
              description="Créez un produit : ses conditions serviront au tarif et aux marges."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEdited({ product: null });
                  }}
                >
                  Créer un produit
                </Button>
              }
            />
          }
          columns={[
            { key: "name", header: "Produit", render: (product) => product.name },
            { key: "branch", header: "Branche", render: (product) => product.branchLabel },
            {
              key: "coverages",
              header: "Garanties",
              isSentence: true,
              render: (product) => <span className="text-sm">{product.coverages.join(", ")}</span>,
            },
            {
              key: "deductible",
              header: "Franchise",
              isNumeric: true,
              render: (product) => moneyOf(product.deductible, product.currency),
            },
            {
              key: "limit",
              header: "Plafond",
              isNumeric: true,
              render: limitText,
            },
            {
              key: "loadings",
              header: "Frais et bénéfice",
              isNumeric: true,
              render: (product) =>
                `${formatRate(product.expenseLoading, LOADING_DIGITS)} et ${formatRate(product.profitLoading, LOADING_DIGITS)}`,
            },
            {
              key: "state",
              header: "État",
              render: (product) => (product.isArchived ? "Archivé" : "Actif"),
            },
            {
              key: "actions",
              header: "Actions",
              render: (product) => (
                <span className="flex flex-wrap items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Pencil size={16} aria-hidden="true" />}
                    aria-label={`Modifier ${product.name}`}
                    onClick={() => {
                      setEdited({ product });
                    }}
                  >
                    Modifier
                  </Button>
                  <ArchiveButton
                    isActive={!product.isArchived}
                    target={product.name}
                    isPending={changes.pendingStatusId === product.id}
                    onToggle={() => {
                      changes.setArchived(product.id, !product.isArchived);
                    }}
                  />
                </span>
              ),
            },
          ]}
        />
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {products === null && problem === null && <Skeleton className="h-40 w-full" />}
      {edited !== null && (
        <ProductEditorModal
          product={edited.product}
          onClose={() => {
            setEdited(null);
          }}
        />
      )}
    </Card>
  );
}
