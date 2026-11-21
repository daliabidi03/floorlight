import { ListOrdered } from "lucide-react";
import { useState } from "react";

import type { OrderResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import {
  ORDER_GROUP_LABELS,
  ORDER_GROUPS,
  type OrderGroup,
  ordersOfGroup,
} from "../utils/order-groups";
import { OrdersTable } from "./OrdersTable";

/** Ce que disaient la description et la phrase « À retenir » : derrière ⓘ (EXT-227). */
const ORDERS_EXPLANATION =
  "Les ordres en attente s'exécutent seuls quand le marché le permet ; vous êtes prévenu en direct. Un ordre au marché s'exécute tout de suite au meilleur prix disponible ; un ordre à cours limité ne s'exécute jamais au-delà de sa limite. « Arrêtés » : annulés, refusés ou expirés.";

/**
 * Les ordres du portefeuille actif (TRD-01), sur toute la largeur sous le terminal (EXT-227) : un
 * filtre par issue (tous, en cours, exécutés, arrêtés), avec le nombre d'ordres de chacun.
 */
export function OrdersPanel({
  portfolioName,
  orders,
  isLoading,
  error,
  onRetry,
}: {
  portfolioName: string;
  orders: OrderResponse[] | null;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const [group, setGroup] = useState<OrderGroup>("ALL");
  const all = orders ?? [];
  return (
    <Card
      title="Ordres du portefeuille"
      icon={<ListOrdered size={18} />}
      description={ORDERS_EXPLANATION}
      actions={
        <span className="text-sm text-text-muted">
          Portefeuille : <span className="text-text">{portfolioName}</span>
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <SegmentedControl
          label="Ordres affichés"
          value={group}
          options={ORDER_GROUPS.map((item) => ({
            value: item,
            label: `${ORDER_GROUP_LABELS[item]} (${String(ordersOfGroup(all, item).length)})`,
          }))}
          onChange={setGroup}
        />
        {isLoading && <Skeleton className="h-32 w-full" />}
        {error !== null && <ErrorState message={toProblem(error).detail} onRetry={onRetry} />}
        {orders !== null && (
          <OrdersTable orders={ordersOfGroup(orders, group)} isFiltered={group !== "ALL"} />
        )}
      </div>
    </Card>
  );
}
