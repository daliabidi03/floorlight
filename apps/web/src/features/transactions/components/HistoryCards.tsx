import { SidePill } from "@/features/trading/components/SidePill";
import { ORDER_TYPE_LABELS, SOURCE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";

import { fees, money, signedAmount } from "../utils/execution-amounts";
import { priceProvenanceOf } from "../utils/price-provenance";

interface HistoryCardsProps {
  items: ExecutionHistoryItemResponse[];
  portfolioNames: Map<string, string>;
  /** Les mêmes colonnes choisies que dans le tableau. */
  visibleColumns: readonly string[];
  onOpen: (item: ExecutionHistoryItemResponse) => void;
}

function HistoryCard({
  item,
  portfolioName,
  visibleColumns,
  onOpen,
}: {
  item: ExecutionHistoryItemResponse;
  portfolioName: string;
  visibleColumns: readonly string[];
  onOpen: () => void;
}) {
  const shows = (key: string) => visibleColumns.includes(key);
  const provenance = priceProvenanceOf(item.priceSource, item.priceMode);
  const trade = [
    shows("quantity") ? formatPlainNumber(item.quantity) : null,
    shows("price") ? money(item.price, item.currency) : null,
  ].filter((part) => part !== null);
  const origin = [
    shows("orderType") ? ORDER_TYPE_LABELS[item.orderType] : null,
    shows("orderType") && item.source !== "MANUAL" ? SOURCE_LABELS[item.source] : null,
    shows("portfolio") ? portfolioName : null,
  ].filter((part) => part !== null);
  return (
    <li className="flex flex-col gap-2 rounded-field border border-border bg-surface-1 p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-medium text-text">
          {item.symbol}
          {shows("side") && <SidePill side={item.side} />}
        </span>
        {shows("notional") && (
          <span className="font-numeric text-text">
            <span className="sr-only">Montant : </span>
            {signedAmount(item.notional, item.currency, item.side)}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-text-muted">
        <span className="font-numeric">{trade.join(" × ")}</span>
        {shows("commission") && (
          <span>
            Frais <span className="font-numeric">{fees(item.commission, item.currency)}</span>
          </span>
        )}
      </div>
      {origin.length > 0 && <p className="text-xs text-text-muted">{origin.join(" · ")}</p>}
      {shows("priceSource") &&
        (provenance.isRecorded ? (
          <span className="self-start">
            <DataBadge kind={provenance.kind} />
          </span>
        ) : (
          <p className="text-xs text-text-muted">Source du prix non enregistrée</p>
        ))}
      <div className="flex items-center justify-between gap-3 border-t border-border pt-1">
        <time dateTime={item.executedAt} className="text-xs text-text-muted">
          {formatDateTime(item.executedAt)}
        </time>
        <Button variant="ghost" size="sm" onClick={onOpen}>
          Ouvrir{" "}
          <span className="sr-only">
            {`le détail de l'exécution ${item.symbol} du ${formatDateTime(item.executedAt)}`}
          </span>
        </Button>
      </div>
    </li>
  );
}

/**
 * L'historique sur un téléphone : une carte par exécution. Le tableau n'y montrait que la date et
 * le portefeuille ; l'instrument, le sens et le montant passent ici en premier.
 */
export function HistoryCards({ items, portfolioNames, visibleColumns, onOpen }: HistoryCardsProps) {
  return (
    <ul aria-label="Historique des transactions" className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {items.map((item) => (
        <HistoryCard
          key={item.executionId}
          item={item}
          portfolioName={portfolioNames.get(item.portfolioId) ?? "—"}
          visibleColumns={visibleColumns}
          onOpen={() => {
            onOpen(item);
          }}
        />
      ))}
    </ul>
  );
}
