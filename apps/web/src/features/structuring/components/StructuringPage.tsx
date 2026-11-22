import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { PageHeader } from "@/shared/ui/PageHeader";
import { type TabItem, Tabs } from "@/shared/ui/Tabs";

import { ModelPortfoliosTab } from "./ModelPortfoliosTab";
import { PoliciesTab } from "./PoliciesTab";
import { StructuredProductsTab } from "./StructuredProductsTab";
import { StructuringMethodTab } from "./StructuringMethodTab";

type StructuringTab = "models" | "policies" | "products" | "method";

/**
 * La structuration (EXT-145, EXT-146, ADR-090) : portefeuilles modèles, politiques de
 * diversification et produits structurés, puis la méthode et ses fiches de formules (EXT-235). Ce
 * que chacun voit dépend de ses permissions ; le serveur vérifie chaque appel.
 */
export function StructuringPage() {
  const { hasPermission } = useCurrentUser();
  const canManage = hasPermission("structuring:manage");
  const items: TabItem<StructuringTab>[] = [
    {
      value: "models",
      label: "Portefeuilles modèles",
      content: <ModelPortfoliosTab canManage={canManage} />,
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
        ]
      : []),
    // La méthode et ses fiches de formules, pour chacun (EXT-235)
    { value: "method", label: "Méthode", content: <StructuringMethodTab /> },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Structuration" isDataFirst />
      <Tabs<StructuringTab> label="Structuration" items={items} defaultValue="models" />
    </div>
  );
}
