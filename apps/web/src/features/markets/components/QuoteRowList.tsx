import { Link } from "react-router";

import type { QuoteProvider } from "@/shared/lib/api/generated/market-engine";

import type { LiveQuote } from "../api/quote-store";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { InstrumentLogo } from "./InstrumentLogo";
import { LivePrice } from "./LivePrice";
import { NonTradableBadge } from "./NonTradableBadge";
import { PriceChange } from "./PriceChange";
import { QuoteSourceMark } from "./QuoteSourceMark";

/** Un instrument d'une liste courte : ce qu'il faut pour l'écrire, sans nouvel appel. */
export interface QuoteRow {
  symbol: string;
  name: string;
  logoUrl: string | null | undefined;
  tickSize: string;
  /** Fournisseur de ses cotations réelles ; vide : toujours simulé (règle d'or 19). */
  provider: QuoteProvider | null | undefined;
  /** Devise de cotation, écrite à côté du cours : une liste mêle USD, INR, JPY… */
  currency: string | undefined;
  /** Faux pour un indice : suivi, jamais négociable (ADR-009), et dit comme tel. */
  isTradable: boolean;
}

/**
 * Une liste courte d'instruments au dernier cours et à la variation du jour, en direct (veille des
 * marchés, EXT-226) : une ligne compacte par instrument, son nom mène à sa fiche ; l'origine du
 * cours est marquée à côté de lui (règle d'or 19).
 */
export function QuoteRowList({
  label,
  rows,
  quotes,
}: {
  label: string;
  rows: readonly QuoteRow[];
  quotes: Record<string, LiveQuote>;
}) {
  const platformSource = useMarketFeedStatus().status?.source;
  return (
    <ol aria-label={label} className="@container flex flex-col divide-y divide-border">
      {rows.map((row) => {
        const live = quotes[row.symbol];
        return (
          <li
            key={row.symbol}
            className="grid min-h-12 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-1.5 @[17rem]:grid-cols-[auto_minmax(0,1fr)_auto]"
          >
            <InstrumentLogo
              logoUrl={row.logoUrl}
              name={row.name}
              symbol={row.symbol}
              size="row"
              isPaced
            />
            <Link
              to={`/markets/${row.symbol}`}
              className="flex min-w-0 flex-1 flex-col hover:text-accent-text"
            >
              <span className="truncate text-sm font-medium text-text">{row.name}</span>
              <span className="flex flex-wrap items-center gap-x-2">
                <span className="font-numeric text-xs text-text-muted">{row.symbol}</span>
                {!row.isTradable && <NonTradableBadge />}
              </span>
            </Link>
            {live === undefined ? (
              <span className="col-start-2 text-sm text-text-muted @[17rem]:col-start-auto">—</span>
            ) : (
              <span className="col-span-full flex min-w-0 flex-wrap items-center justify-between gap-x-1 text-sm @[17rem]:col-span-1 @[17rem]:flex-col @[17rem]:items-end">
                <span className="inline-flex flex-wrap items-center gap-1 @[17rem]:justify-end">
                  <QuoteSourceMark
                    source={live.quote.source}
                    provider={row.provider}
                    platformSource={platformSource}
                  />
                  <LivePrice live={live} tickSize={row.tickSize} />
                  {row.currency !== undefined && (
                    <span className="font-numeric text-xs text-text-muted">{row.currency}</span>
                  )}
                </span>
                <PriceChange quote={live.quote} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
