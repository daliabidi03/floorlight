import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode } from "react";

import { SidePill } from "@/features/trading/components/SidePill";
import { Button } from "@/shared/ui/Button";
import { ORDER_TYPE_LABELS, SOURCE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatNumber, formatPlainNumber } from "@/shared/i18n/format";
import type {
  ExecutionHistoryItemResponse,
  ListExecutionsSort,
} from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { minorUnitsOf } from "@/shared/i18n/currencies";
import { DataBadge } from "@/shared/ui/DataBadge";

import { priceProvenanceOf } from "../utils/price-provenance";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { InfoBubble } from "@/shared/ui/InfoBubble";

interface HistoryTableProps {
  items: ExecutionHistoryItemResponse[];
  portfolioNames: Map<string, string>;
  sort: ListExecutionsSort;
  isAscending: boolean;
  onSort: (sort: ListExecutionsSort) => void;
  /** Les colonnes choisies (EXT-231) ; la date et l'instrument restent toujours. */
  visibleColumns: readonly string[];
  /** Ouvre le détail d'une exécution : tous les champs qu'envoie le serveur. */
  onOpen: (item: ExecutionHistoryItemResponse) => void;
}

interface Column {
  key: string;
  header: string;
  sort?: ListExecutionsSort;
  /** Terme financier de l'en-tête : bulle « C'est quoi ? » (EXT-08). */
  glossaryCode?: GlossaryCode;
  isNumeric?: boolean;
  render: (item: ExecutionHistoryItemResponse) => ReactNode;
}

/** Au plus de décimales d'un prix ou de frais (une paire de devises en a cinq, des frais quatre). */
const MAX_DECIMALS = 6;

/**
 * Un montant dans la devise de cotation : « 1 823,50 USD ». Au moins deux décimales, pour qu'une
 * colonne se lise d'un coup d'œil (docs/02 §11), et jamais moins que la valeur exacte n'en a
 * (« 1,08345 » reste entier, règle d'or 19).
 */
function money(value: string, currency: string): string {
  return `${formatNumber(value, 2, MAX_DECIMALS)} ${currency}`;
}

/**
 * Des frais aux décimales de leur devise, comme dans le journal du portefeuille (AUD-33) ; leur
 * valeur exacte reste dans le panneau d'une exécution.
 */
function fees(value: string, currency: string): string {
  const units = minorUnitsOf(currency);
  // Arrondi au pair le plus proche, comme le journal tenu par core-api (CLAUDE.md § 9)
  const rounded = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: units,
    maximumFractionDigits: units,
    roundingMode: "halfEven",
  }).format(Number(value));
  return `${rounded} ${currency}`;
}

/** Transactions d'une page, triées par le serveur (TRD-05) ; chiffres à droite, en police mono. */
export function HistoryTable({
  items,
  portfolioNames,
  sort,
  isAscending,
  onSort,
  visibleColumns,
  onOpen,
}: HistoryTableProps) {
  const allColumns: Column[] = [
    {
      key: "executedAt",
      header: "Exécutée le",
      sort: "EXECUTED_AT",
      render: (item) => (
        <span className="whitespace-nowrap">{formatDateTime(item.executedAt)}</span>
      ),
    },
    {
      key: "portfolio",
      header: "Portefeuille",
      // Sur une ligne : un nom de concours long ne fait plus une ligne de 110 px (EXT-242)
      render: (item) => {
        const name = portfolioNames.get(item.portfolioId) ?? "—";
        return (
          <span className="block max-w-40 truncate" title={name}>
            {name}
          </span>
        );
      },
    },
    { key: "symbol", header: "Instrument", sort: "SYMBOL", render: (item) => item.symbol },
    { key: "side", header: "Sens", render: (item) => <SidePill side={item.side} /> },
    {
      key: "orderType",
      header: "Type d'ordre",
      render: (item) => (
        <>
          <span className="block whitespace-nowrap">{ORDER_TYPE_LABELS[item.orderType]}</span>
          {item.source !== "MANUAL" && (
            <span className="block text-xs text-text-muted">{SOURCE_LABELS[item.source]}</span>
          )}
        </>
      ),
    },
    {
      key: "quantity",
      header: "Quantité",
      sort: "QUANTITY",
      isNumeric: true,
      render: (item) => formatPlainNumber(item.quantity),
    },
    {
      key: "price",
      header: "Prix",
      sort: "PRICE",
      isNumeric: true,
      render: (item) => (
        <span className="whitespace-nowrap">{money(item.price, item.currency)}</span>
      ),
    },
    {
      // ADR-107 D1 (AUD-04) : la source du prix de chaque exécution, jamais devinée après coup
      key: "priceSource",
      header: "Source du prix",
      render: (item) => {
        const provenance = priceProvenanceOf(item.priceSource, item.priceMode);
        return provenance.isRecorded ? (
          <DataBadge kind={provenance.kind} />
        ) : (
          <span className="text-xs whitespace-nowrap text-text-muted" title={provenance.label}>
            Non enregistrée
          </span>
        );
      },
    },
    {
      key: "notional",
      header: "Montant",
      sort: "NOTIONAL",
      isNumeric: true,
      render: (item) => (
        <span className="whitespace-nowrap">{money(item.notional, item.currency)}</span>
      ),
    },
    {
      key: "commission",
      header: "Frais",
      glossaryCode: "brokerage-fee",
      isNumeric: true,
      render: (item) => (
        <span className="whitespace-nowrap">{fees(item.commission, item.currency)}</span>
      ),
    },
    {
      key: "detail",
      header: "Détail",
      render: (item) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onOpen(item);
          }}
        >
          Ouvrir{" "}
          <span className="sr-only">
            {`le détail de l'exécution ${item.symbol} du ${formatDateTime(item.executedAt)}`}
          </span>
        </Button>
      ),
    },
  ];
  const columns = allColumns.filter(
    (column) => column.key === "detail" || visibleColumns.includes(column.key),
  );

  // « relative » : le texte pour lecteur d'écran des boutons « Ouvrir » est positionné en absolu ;
  // sans ancêtre positionné, il échapperait au défilement du tableau et élargirait la page.
  return (
    <div className="relative max-h-[36rem] overflow-auto rounded-card border border-border">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Historique des transactions</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const isSorted = column.sort === sort;
              const Icon = isSorted ? (isAscending ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    column.sort === undefined
                      ? undefined
                      : isSorted
                        ? isAscending
                          ? "ascending"
                          : "descending"
                        : "none"
                  }
                  className={classNames(
                    "sticky top-0 z-10 border-b border-border bg-surface-2 px-2.5 py-2 font-medium text-text-muted",
                    column.key === "detail" && "right-0 z-20 border-l",
                    column.isNumeric === true ? "text-right" : "text-left",
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {column.sort === undefined ? (
                      column.header
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (column.sort !== undefined) {
                            onSort(column.sort);
                          }
                        }}
                        className="inline-flex min-h-(--control-sm) items-center gap-1 hover:text-text"
                      >
                        {column.header}
                        <Icon size={14} aria-hidden="true" />
                      </button>
                    )}
                    {column.glossaryCode !== undefined && (
                      <InfoBubble code={column.glossaryCode} label={column.header} />
                    )}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.executionId}
              className="border-b border-border last:border-b-0 hover:bg-surface-2"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={classNames(
                    // Un tableau dense : l'historique se lit ligne à ligne (EXT-242, B.2)
                    "px-2.5 py-1 text-text",
                    column.key === "detail" && "sticky right-0 border-l border-border bg-surface-1",
                    column.isNumeric === true ? "text-right font-numeric" : "text-left",
                  )}
                >
                  {column.render(item)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
