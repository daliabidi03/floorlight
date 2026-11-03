import { Lock } from "lucide-react";
import { Link } from "react-router";

import type {
  PublicInstrumentRow,
  PublicPlaceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";

import { ASSET_CLASS_LABELS } from "../utils/labels";
import { formatPrice } from "../utils/price-format";
import { changeRatioOf, QUOTE_SOURCE_BADGES } from "../utils/public-quote";
import { NonTradableBadge } from "./NonTradableBadge";
import { SessionStateBadge } from "./SessionStateBadge";

interface PublicInstrumentTableProps {
  rows: PublicInstrumentRow[];
  placesByCode: Map<string, PublicPlaceResponse>;
}

const NO_VALUE = <span className="text-text-muted">—</span>;

/** Le cours d'une ligne : affichable avec sa source, réservé avec un cadenas, ou pas encore publié. */
function PriceCell({ row }: { row: PublicInstrumentRow }) {
  if (row.isQuoteReserved) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-text-muted">
        <Lock size={14} aria-hidden="true" />
        Réservé aux inscrits
      </span>
    );
  }
  if (row.quote === null) {
    return NO_VALUE;
  }
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2 md:justify-start">
      <span className="font-numeric text-text">
        {formatPrice(row.quote.price, row.instrument.tickSize)}{" "}
        <span className="text-xs text-text-muted">{row.instrument.currency}</span>
      </span>
      <DataBadge kind={QUOTE_SOURCE_BADGES[row.quote.source]} isCompact />
    </span>
  );
}

/**
 * Le catalogue d'un visiteur (ADR-029 D2, D3) : chaque instrument mène à sa fiche publique ; un
 * cours de fournisseur tiers est nommé « Réservé aux inscrits », jamais remplacé par un autre.
 */
export function PublicInstrumentTable({ rows, placesByCode }: PublicInstrumentTableProps) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Instruments du catalogue</caption>
        <thead>
          <tr className="border-b border-border text-left text-text-muted">
            <th scope="col" className="py-3 pr-4 font-medium">
              <TermLabel label="Instrument" code="instrument" />
            </th>
            <th scope="col" className="py-3 pr-4 text-right font-medium md:text-left">
              <TermLabel label="Dernier cours" code="last-price" />
            </th>
            <th scope="col" className="hidden py-3 pr-4 font-medium md:table-cell">
              <TermLabel label="Variation" code="price-change" />
            </th>
            <th scope="col" className="hidden py-3 pr-4 font-medium lg:table-cell">
              <TermLabel label="Place de cotation" code="exchange" />
            </th>
            <th scope="col" className="hidden py-3 font-medium lg:table-cell">
              <TermLabel label="Classe d'actifs" code="asset-class" />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { instrument, quote } = row;
            const place = placesByCode.get(instrument.marketCode);
            return (
              <tr key={instrument.symbol} className="border-b border-border last:border-0">
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <Link
                    to={`/markets/${instrument.symbol}`}
                    className="font-medium text-text hover:text-accent-text"
                  >
                    {instrument.name}
                  </Link>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="font-numeric text-xs text-text-muted">
                      {instrument.symbol}
                    </span>
                    {!instrument.isTradable && <NonTradableBadge />}
                  </span>
                </th>
                <td className="py-3 pr-4 text-right md:text-left">
                  <PriceCell row={row} />
                </td>
                <td className="hidden py-3 pr-4 md:table-cell">
                  {quote === null ? (
                    NO_VALUE
                  ) : (
                    <ChangeValue ratio={changeRatioOf(quote.price, quote.previousClose)} />
                  )}
                </td>
                <td className="hidden py-3 pr-4 lg:table-cell">
                  <span className="flex flex-col items-start gap-1">
                    <span>{place?.name ?? instrument.marketCode}</span>
                    {place !== undefined && <SessionStateBadge state={place.sessionState} />}
                  </span>
                </td>
                <td className="hidden py-3 text-text-muted lg:table-cell">
                  {instrument.sectorLabel ?? ASSET_CLASS_LABELS[instrument.assetClass].singular}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
