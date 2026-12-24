import { Lock } from "lucide-react";
import { Link } from "react-router";

import type {
  PublicInstrumentRow,
  PublicPlaceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";

import { ariaSortOf, type CatalogueSort } from "../utils/catalogue-query";
import { instrumentKind } from "../utils/labels";
import { formatPrice } from "../utils/price-format";
import { changeRatioOf, QUOTE_SOURCE_BADGES } from "../utils/public-quote";
import { InstrumentLogo } from "./InstrumentLogo";
import { NonTradableBadge } from "./NonTradableBadge";
import { SessionStateBadge } from "./SessionStateBadge";
import { SortHeader } from "./SortHeader";
import { priceUnitOf } from "../utils/price-unit";

interface PublicInstrumentTableProps {
  rows: PublicInstrumentRow[];
  placesByCode: Map<string, PublicPlaceResponse>;
  sort: CatalogueSort | null;
  onSortChange: (sort: CatalogueSort | null) => void;
}

const NO_VALUE = <span className="text-text-muted">—</span>;

/** Le cours d'une ligne : affichable avec sa source, réservé avec un cadenas, ou pas encore publié. */
function PriceCell({ row }: { row: PublicInstrumentRow }) {
  if (row.isQuoteReserved) {
    return (
      <span title="Visible après connexion" className="inline-flex text-text-muted">
        <Lock size={16} aria-hidden="true" />
        <span className="sr-only">Visible après connexion</span>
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
        <span className="text-xs text-text-muted">{priceUnitOf(row.instrument)}</span>
      </span>
      <DataBadge kind={QUOTE_SOURCE_BADGES[row.quote.source]} isCompact />
    </span>
  );
}

/**
 * Le catalogue d'un visiteur (ADR-029 D2, D3) : chaque instrument mène à sa fiche publique ; un
 * cours de fournisseur tiers porte un cadenas, jamais remplacé par un autre ; la page dit une fois,
 * au-dessus, qu'il est visible après connexion.
 */
export function PublicInstrumentTable({
  rows,
  placesByCode,
  sort,
  onSortChange,
}: PublicInstrumentTableProps) {
  // Une page dont tous les cours sont réservés n'affiche pas deux colonnes de cadenas (ADR-115) ;
  // triée par cours ou variation, elle les garde : le tri se change dans leur en-tête
  const hasQuotes =
    rows.some((row) => row.quote !== null) ||
    sort?.column === "LAST_PRICE" ||
    sort?.column === "DAY_CHANGE";
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Instruments du catalogue</caption>
        <thead>
          <tr className="border-b border-border text-left text-text-muted">
            <th scope="col" aria-sort={ariaSortOf(sort, "NAME")} className="py-2 pr-4 font-medium">
              <SortHeader label="Instrument" column="NAME" sort={sort} onChange={onSortChange} />
            </th>
            {hasQuotes && (
              <>
                <th
                  scope="col"
                  aria-sort={ariaSortOf(sort, "LAST_PRICE")}
                  className="py-2 pr-4 text-right font-medium md:text-left"
                >
                  <SortHeader
                    label="Dernier cours"
                    column="LAST_PRICE"
                    sort={sort}
                    onChange={onSortChange}
                  />
                </th>
                <th
                  scope="col"
                  aria-sort={ariaSortOf(sort, "DAY_CHANGE")}
                  className="hidden py-2 pr-4 font-medium md:table-cell"
                >
                  <SortHeader
                    label="Variation"
                    column="DAY_CHANGE"
                    sort={sort}
                    onChange={onSortChange}
                  />
                </th>
              </>
            )}
            <th
              scope="col"
              aria-sort={ariaSortOf(sort, "MARKET")}
              className="hidden py-2 pr-4 font-medium lg:table-cell"
            >
              <SortHeader
                label="Place de cotation"
                column="MARKET"
                sort={sort}
                onChange={onSortChange}
              />
            </th>
            <th scope="col" className="hidden py-3 font-medium lg:table-cell">
              {/* La classe, ou le secteur d'une action : l'en-tête dit les deux (EXT-241, V-45) */}
              <TermLabel label="Classe ou secteur" code="asset-class" />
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
                    className="inline-flex items-center gap-2 font-medium text-text hover:text-accent-text"
                  >
                    <InstrumentLogo
                      logoUrl={instrument.logoUrl}
                      name={instrument.name}
                      symbol={instrument.symbol}
                      size="row"
                    />
                    {instrument.name}
                  </Link>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="font-numeric text-sm text-text-muted">
                      {instrument.symbol}
                    </span>
                    {!instrument.isTradable && <NonTradableBadge />}
                  </span>
                </th>
                {hasQuotes && (
                  <>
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
                  </>
                )}
                <td className="hidden py-3 pr-4 lg:table-cell">
                  <span className="flex flex-col items-start gap-1">
                    <span>{place?.name ?? instrument.marketCode}</span>
                    {place !== undefined && <SessionStateBadge state={place.sessionState} />}
                  </span>
                </td>
                <td className="hidden py-3 text-text-muted lg:table-cell">
                  {instrument.sectorLabel ?? instrumentKind(instrument)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
