import { X } from "lucide-react";

import { useTickSizes } from "@/features/markets/hooks/useInstrumentCatalogue";
import { formatPrice } from "@/features/markets/utils/price-format";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import type { OrderResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { useToastStore } from "@/shared/ui/toast-store";

import { useCancelOrderAction } from "../hooks/useOrders";
import { ORDER_TYPE_LABELS, SIDE_LABELS, SOURCE_LABELS, isActive } from "../utils/labels";
import { ModifyOrderModal } from "./ModifyOrderModal";
import { OrderStatusBadge } from "./OrderStatusBadge";

function CancelOrderButton({ order }: { order: OrderResponse }) {
  const cancel = useCancelOrderAction();
  const notify = useToastStore((state) => state.notify);
  return (
    <Button
      variant="danger"
      size="sm"
      icon={<X size={16} aria-hidden="true" />}
      aria-label={`Annuler l'ordre ${order.symbol}`}
      disabled={cancel.isPending}
      onClick={() => {
        cancel.mutate(
          { orderId: order.id },
          {
            onSuccess: () => {
              notify({
                tone: "success",
                title: "Ordre annulé",
                description: `${order.symbol} : ce qui restait est annulé.`,
              });
            },
            onError: (error) => {
              notify({
                tone: "error",
                title: "Annulation impossible",
                description: toProblem(error).detail,
              });
            },
          },
        );
      }}
    >
      Annuler
    </Button>
  );
}

/** Un prix aux décimales du pas de l'instrument (« 191,60 »), ou tel quel si le pas est inconnu. */
function priceText(price: string, tickSize: string | undefined): string {
  return tickSize === undefined ? formatPlainNumber(price, 10) : formatPrice(price, tickSize);
}

function prices(order: OrderResponse, tickSize: string | undefined): string {
  const parts = [
    order.stopPrice === null ? null : `seuil ${priceText(order.stopPrice, tickSize)}`,
    order.limitPrice === null ? null : `limite ${priceText(order.limitPrice, tickSize)}`,
  ].filter((part) => part !== null);
  return parts.join(" · ");
}

function columns(
  timezone: string,
  tickSizes: Record<string, string>,
): DataTableColumn<OrderResponse>[] {
  return [
    {
      key: "createdAt",
      header: "Passé le",
      render: (order) => (
        <span className="font-numeric whitespace-nowrap">
          {formatDateTime(order.createdAt, timezone)}
        </span>
      ),
      sortValue: (order) => order.createdAt,
    },
    {
      key: "symbol",
      header: "Instrument",
      render: (order) => <span className="font-numeric">{order.symbol}</span>,
      sortValue: (order) => order.symbol,
    },
    {
      key: "side",
      header: "Sens",
      render: (order) => SIDE_LABELS[order.side],
      sortValue: (order) => order.side,
    },
    {
      key: "type",
      header: "Type",
      render: (order) => (
        <span>
          {ORDER_TYPE_LABELS[order.orderType]}
          {order.source !== "MANUAL" && (
            <span className="block text-xs text-text-muted">{SOURCE_LABELS[order.source]}</span>
          )}
          {prices(order, tickSizes[order.symbol]) !== "" && (
            <span className="block text-xs text-text-muted">
              {prices(order, tickSizes[order.symbol])}
            </span>
          )}
        </span>
      ),
      sortValue: (order) => order.orderType,
    },
    {
      key: "quantity",
      header: "Exécuté / total",
      isNumeric: true,
      render: (order) => (
        <span className="whitespace-nowrap">
          {formatPlainNumber(order.filledQuantity, 8)} / {formatPlainNumber(order.quantity, 8)}
        </span>
      ),
      sortValue: (order) => Number(order.quantity),
    },
    {
      key: "averageFillPrice",
      header: "Prix moyen",
      glossaryCode: "average-price",
      isNumeric: true,
      render: (order) =>
        order.averageFillPrice === null ? "—" : formatPlainNumber(order.averageFillPrice, 10),
      sortValue: (order) => Number(order.averageFillPrice ?? 0),
    },
    {
      key: "status",
      header: "Statut",
      render: (order) => (
        <span className="flex flex-col items-start gap-1">
          <OrderStatusBadge status={order.status} />
          {order.statusDetail !== null && (
            <span className="text-xs text-text-muted">{order.statusDetail}</span>
          )}
          {order.expiresAt !== null && isActive(order.status) && (
            <span className="text-xs text-text-muted">
              Expire le {formatDateTime(order.expiresAt, timezone)}
            </span>
          )}
        </span>
      ),
      sortValue: (order) => order.status,
    },
    {
      key: "actions",
      header: "Actions",
      render: (order) =>
        isActive(order.status) ? (
          <span className="flex flex-wrap gap-2">
            <ModifyOrderModal order={order} />
            <CancelOrderButton order={order} />
          </span>
        ) : null,
    },
  ];
}

/** Ordres d'un portefeuille (TRD-01) : statut expliqué, modification et annulation des ordres actifs. */
export function OrdersTable({ orders }: { orders: OrderResponse[] }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const tickSizes = useTickSizes();
  return (
    <DataTable
      caption="Ordres du portefeuille"
      columns={columns(timezone, tickSizes)}
      rows={orders}
      getRowId={(order) => order.id}
      emptyState={
        <EmptyState
          title="Aucun ordre pour l'instant"
          description="Vos ordres apparaissent ici dès leur envoi : exécutés, en attente, refusés ou annulés."
        />
      }
    />
  );
}
