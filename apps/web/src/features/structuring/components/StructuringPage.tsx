import { Blocks } from "lucide-react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useUrlTab } from "@/shared/lib/use-url-tab";
import { DataBadge } from "@/shared/ui/DataBadge";
import { LabDisclaimer } from "@/shared/ui/LabDisclaimer";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";
import { type TabItem, Tabs } from "@/shared/ui/Tabs";

import { ModelBuilderTab } from "./ModelBuilderTab";
import { ModelPortfoliosTab } from "./ModelPortfoliosTab";
import { PoliciesTab } from "./PoliciesTab";
import { StructuredProductsTab } from "./StructuredProductsTab";
import { StructuringMethodTab } from "./StructuringMethodTab";

type StructuringTab = "models" | "policies" | "products" | "builder" | "method";

/**
 * La structuration (EXT-145, EXT-146, ADR-090) : portefeuilles modèles, politiques de
 * diversification, produits structurés, la construction d'un modèle, puis la méthode et ses fiches
 * de formules (EXT-235, EXT-236). Ce que chacun voit dépend de ses permissions ; le serveur vérifie
 * chaque appel. L'onglet ouvert est gardé dans l'adresse.
 */
export function StructuringPage() {
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("structuring:manage");
  const tabs: StructuringTab[] = canManage
    ? ["models", "policies", "products", "builder", "method"]
    : ["models", "policies", "method"];
  const [tab, selectTab] = useUrlTab(tabs);
  const items: TabItem<StructuringTab>[] = [
    {
      value: "models",
      label: "Portefeuilles modèles",
      content: (
        <ModelPortfoliosTab
          canManage={canManage}
          onBuild={() => {
            selectTab("builder");
          }}
        />
      ),
    },
    {
      value: "policies",
      label: "Politiques",
      content: (
        <PoliciesTab
          canManage={canManage}
          canApprove={hasPermission("diversification_policy:approve")}
          canAdopt={hasPermission("portfolio:manage")}
        />
      ),
    },
    ...(canManage
      ? [
          {
            value: "products" as const,
            label: "Produits structurés",
            content: <StructuredProductsTab />,
          },
          {
            value: "builder" as const,
            label: "Construire un modèle",
            content: (
              <ModelBuilderTab
                onBuilt={() => {
                  selectTab("models");
                }}
              />
            ),
          },
        ]
      : []),
    // La méthode et ses fiches de formules, pour chacun (EXT-235)
    { value: "method", label: "Méthode", content: <StructuringMethodTab /> },
  ];
  return (
    <div className="flex flex-col gap-8">
      <WorkspaceHeader
        trail={[{ label: "Intelligence Lab" }, { label: "Structuration" }]}
        icon={<Blocks size={22} />}
        isCompact
        title="Structuration financière"
        badges={<DataBadge kind="computed" />}
      />
      {/* Le bandeau commun de l'Intelligence Lab (EXT-243, jury) */}
      <LabDisclaimer />
      {/* Les onglets métier, agrandis (ADR-104) : même style que partout, en plus lisible */}
      {/* Les onglets et leur contenu : l'objet principal (EXT-243, partie C) */}
      <div className="min-w-0" data-primary>
        <Tabs<StructuringTab>
          label="Structuration"
          items={items}
          value={tab}
          onValueChange={selectTab}
          isLarge
        />
      </div>
    </div>
  );
}
