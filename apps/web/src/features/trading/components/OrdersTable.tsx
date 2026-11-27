import { X } from "lucide-react";

import { useTickSizes } from "@/features/markets/hooks/useInstrumentCatalogue";
import { formatPrice } from "@/features/markets/utils/price-format";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import type { OrderResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { CardHint } from "@/shared/ui/CardHint";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { useCancelOrderAction } from "../hooks/useOrders";
import { ORDER_TYPE_LABELS, SOURCE_LABELS, TIME_IN_FORCE_LABELS, isActive } from "../utils/labels";
import { ModifyOrderModal } from "./ModifyOrderModal";
import { OrderAnalysisModal } from "./OrderAnalysisModal";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { SidePill } from "./SidePill";

function CancelOrderButton({ order }: { order: OrderResponse }) {
  const cancel = useCancelOrderAction();
  return (
    <Button
      variant="danger"
      size="sm"
      icon={<X size={16} aria-hidden="true" />}
      aria-label={`Annuler l'ordre ${order.symbol}`}
      disabled={cancel.isPending}
      onClick={() => {
        cancel.mutate({ orderId: order.id });
      }}
    >
      <span className="sr-only">Annuler</span>
    </Button>
  );
}

/** L'explication d'un statut et l'échéance d'un ordre actif, en une phrase ; rien s'il n'y en a pas. */
function statusHintOf(order: OrderResponse, timezone: string): string | null {
  const parts = [
    order.statusDetail,
    order.expiresAt !== null && isActive(order.status)
      ? `Expire le ${formatDateTime(order.expiresAt, timezone)}.`
      : null,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" ");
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

/** Au-delà d'une minute après l'envoi, la date du dernier changement de l'ordre est dite. */
const UPDATE_NOTICE_MS = 60_000;

function isChangedAfterCreation(order: OrderResponse): boolean {
  return Date.parse(order.updatedAt) - Date.parse(order.createdAt) > UPDATE_NOTICE_MS;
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
        <span className="flex flex-col">
          <span className="font-numeric whitespace-nowrap">
            {formatDateTime(order.createdAt, timezone)}
          </span>
          {/* Dernier changement (exécution, modification, annulation) : un champ de l'ordre (EXT-231) */}
          {isChangedAfterCreation(order) && (
            <span className="whitespace-nowrap text-xs text-text-muted">
              modifié le {formatDateTime(order.updatedAt, timezone)}
            </span>
          )}
        </span>
      ),
      sortValue: (order) => order.createdAt,
    },
    {
      key: "symbol",
      header: "Instrument",
      render: (order) => (
        <span className="flex flex-col">
          <span className="font-numeric font-medium text-text">{order.symbol}</span>
          {order.source !== "MANUAL" && (
            <span className="text-xs text-text-muted">{SOURCE_LABELS[order.source]}</span>
          )}
        </span>
      ),
      sortValue: (order) => order.symbol,
    },
    {
      key: "side",
      header: "Sens",
      render: (order) => <SidePill side={order.side} />,
      sortValue: (order) => order.side,
    },
    {
      key: "type",
      header: "Type d'ordre",
      render: (order) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap text-text">{ORDER_TYPE_LABELS[order.orderType]}</span>
          {prices(order, tickSizes[order.symbol]) !== "" && (
            <span className="font-numeric text-xs text-text-muted">
              {prices(order, tickSizes[order.symbol])}
            </span>
          )}
          {order.isStopTriggered && <span className="text-xs text-text-muted">seuil franchi</span>}
        </span>
      ),
      sortValue: (order) => order.orderType,
    },
    {
      key: "timeInForce",
      header: "Validité",
      render: (order) => (
        <span className="whitespace-nowrap">{TIME_IN_FORCE_LABELS[order.timeInForce]}</span>
      ),
      sortValue: (order) => order.timeInForce,
    },
    {
      key: "quantity",
      header: "Exécuté / total",
      glossaryCode: "partial-fill",
      isNumeric: true,
      render: (order) => (
        <span className="whitespace-nowrap">
          {formatPlainNumber(order.filledQuantity, 8)} / {formatPlainNumber(order.quantity, 8)}
        </span>
      ),
      sortValue: (order) => Number(order.quantity),
    },
    {
      key: "fillPrice",
      header: "Prix d'exécution",
      isNumeric: true,
      render: (order) =>
        order.averageFillPrice === null ? (
          <span className="text-text-muted">—</span>
        ) : (
          <span className="whitespace-nowrap">
            {priceText(order.averageFillPrice, tickSizes[order.symbol])}
          </span>
        ),
      sortValue: (order) => Number(order.averageFillPrice ?? "0"),
    },
    {
      key: "status",
      header: "Statut",
      render: (order) => (
        // Le statut toujours écrit ; son explication et l'échéance derrière ⓘ, dans une ligne de
        // 36 px (EXT-242, B.4)
        <span className="inline-flex items-center gap-1">
          <OrderStatusBadge status={order.status} />
          {statusHintOf(order, timezone) !== null && (
            <CardHint title="ce statut" text={statusHintOf(order, timezone) ?? ""} />
          )}
        </span>
      ),
      sortValue: (order) => order.status,
    },
    {
      key: "actions",
      header: "Actions",
      render: (order) => (
        <span className="flex flex-wrap gap-2">
          <OrderAnalysisModal order={order} tickSize={tickSizes[order.symbol] ?? "0.01"} />
          {isActive(order.status) && (
            <>
              <ModifyOrderModal order={order} />
              <CancelOrderButton order={order} />
            </>
          )}
        </span>
      ),
    },
  ];
}

/**
 * Ordres d'un portefeuille (TRD-01) : une colonne par donnée (instrument, sens, type, quantité
 * exécutée, prix d'exécution, EXT-227), statut expliqué, modification et annulation des ordres actifs.
 */
export function OrdersTable({
  orders,
  isFiltered = false,
}: {
  orders: OrderResponse[];
  /** Un filtre de statut est choisi (EXT-227) : l'état vide le dit. */
  isFiltered?: boolean;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const tickSizes = useTickSizes();
  return (
    <DataTable
      caption="Ordres du portefeuille"
      // Lignes de 36 px : un tableau d'ordres est dense (EXT-242, B.2)
      isDense
      columns={columns(timezone, tickSizes)}
      rows={orders}
      getRowId={(order) => order.id}
      emptyState={
        isFiltered ? (
          <EmptyState
            title="Aucun ordre dans ce groupe"
            description="Choisissez « Tous » pour revoir chaque ordre du portefeuille."
          />
        ) : (
          <EmptyState
            title="Aucun ordre pour l'instant"
            description="Vos ordres apparaissent ici dès leur envoi : exécutés, en attente, refusés ou annulés."
          />
        )
      }
    />
  );
}
