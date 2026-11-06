import { useState } from "react";

import { PageHeader } from "@/shared/ui/PageHeader";
import { PillTabs } from "@/shared/ui/PillTabs";

import { ClaimsPanel } from "./ClaimsPanel";
import { InsuranceDatasetCard } from "./InsuranceDatasetCard";
import { MarginsPanel } from "./MarginsPanel";
import { PricingPanel } from "./PricingPanel";
import { ProductsCard } from "./ProductsCard";

type ActuarialTab = "products" | "pricing" | "margins" | "claims";

/** Le module d'actuariat (ACT-00 à ACT-04) : du produit à la provision, sur de vrais contrats. */
export function ActuarialPage() {
  const [tab, setTab] = useState<ActuarialTab>("products");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ce produit d'assurance est-il bien tarifé ?"
        description="Composer un produit, le tarifer, mesurer sa marge, provisionner et simuler le risque."
      />
      <PillTabs<ActuarialTab>
        label="Parties de l'actuariat"
        value={tab}
        onChange={setTab}
        items={[
          {
            value: "products",
            label: "Produits",
            content: (
              <div className="flex flex-col gap-6">
                <ProductsCard />
                <InsuranceDatasetCard />
              </div>
            ),
          },
          { value: "pricing", label: "Tarification", content: <PricingPanel /> },
          { value: "margins", label: "Marges", content: <MarginsPanel /> },
          { value: "claims", label: "Sinistralité", content: <ClaimsPanel /> },
        ]}
      />
    </div>
  );
}
