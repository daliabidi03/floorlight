import { useState } from "react";
import { useSearchParams } from "react-router";

import { PageHeader } from "@/shared/ui/PageHeader";
import { Tabs } from "@/shared/ui/Tabs";

import { useProducts } from "../hooks/useProducts";
import { ClaimsPanel } from "./ClaimsPanel";
import { InsuranceDatasetCard } from "./InsuranceDatasetCard";
import { MarginsPanel } from "./MarginsPanel";
import { PricingPanel } from "./PricingPanel";
import { ProductsCard } from "./ProductsCard";
import { ReservingPanel } from "./ReservingPanel";
import { ActuarialGuidedPath } from "./ActuarialGuidedPath";
import { RuinPanel } from "./RuinPanel";

type ActuarialTab = "products" | "pricing" | "margins" | "claims" | "reserving" | "ruin";

const TABS: readonly string[] = ["products", "pricing", "margins", "claims", "reserving", "ruin"];

function isTab(value: string | null): value is ActuarialTab {
  return value !== null && TABS.includes(value);
}

function ProductsPanel() {
  const products = useProducts();
  const isProductsSettled = products.products !== null || products.problem !== null;
  return (
    <div className="flex flex-col gap-6">
      <div className="min-w-0" data-primary>
        <ProductsCard {...products} />
      </div>
      {/* Les contrats suivent la hauteur du tableau une fois sa lecture terminée. */}
      {isProductsSettled && <InsuranceDatasetCard />}
    </div>
  );
}

/** Le module d'actuariat (ACT-00 à ACT-04) : du produit à la provision, sur de vrais contrats. */
export function ActuarialPage() {
  const [params] = useSearchParams();
  const asked = params.get("onglet");
  const [tab, setTab] = useState<ActuarialTab>(isTab(asked) ? asked : "products");
  const studyId = params.get("etude");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Actuariat de l'assurance" />
      <ActuarialGuidedPath />
      <Tabs<ActuarialTab>
        label="Parties de l'actuariat"
        value={tab}
        onValueChange={setTab}
        items={[
          {
            value: "products",
            label: "Produits",
            content: <ProductsPanel />,
          },
          { value: "pricing", label: "Tarification", content: <PricingPanel /> },
          { value: "margins", label: "Marges", content: <MarginsPanel /> },
          { value: "claims", label: "Sinistralité", content: <ClaimsPanel /> },
          {
            value: "reserving",
            label: "Provisions",
            content: <ReservingPanel studyId={studyId} />,
          },
          { value: "ruin", label: "Risques", content: <RuinPanel studyId={studyId} /> },
        ]}
      />
    </div>
  );
}
