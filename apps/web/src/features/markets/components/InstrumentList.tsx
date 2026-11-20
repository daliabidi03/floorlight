import { memo, useEffect, useRef, ViewTransition } from "react";
import { Link } from "react-router";

import type {
  InstrumentSummary,
  MarketResponse,
  MarketStatusResponse,
  SortColumn,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { useFixedRowWindow } from "@/shared/lib/use-fixed-row-window";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Skeleton } from "@/shared/ui/Skeleton";

import type { LiveQuote } from "../api/quote-store";
import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { ariaSortOf, type CatalogueSort } from "../utils/catalogue-query";
import { ASSET_CLASS_LABELS } from "../utils/labels";
import { quoteFreshness } from "../utils/quote-freshness";
import { instrumentTransitionName } from "../utils/view-transition";
import { LivePrice } from "./LivePrice";
import { NonTradableBadge } from "./NonTradableBadge";
import { PriceChange } from "./PriceChange";
import { QuoteSourceMark } from "./QuoteSourceMark";
import { SessionStateBadge } from "./SessionStateBadge";
import { SortHeader } from "./SortHeader";
import { InstrumentLogo } from "./InstrumentLogo";

/** Hauteur fixe d'une ligne : la liste virtuelle place chaque ligne sans la mesurer. */
const ROW_HEIGHT_PX = 76;
/** Lignes dessinées au-delà de l'écran, pour un défilement sans blanc. */
const OVERSCAN = 8;
/** La page suivante est demandée quand il reste moins de 20 lignes chargées sous l'écran. */
const LOAD_AHEAD_ROWS = 20;
/** Lignes d'attente pendant le chargement de la première page : le cadre a déjà sa taille. */
const LOADING_ROWS = 8;
/** Les cotations suivent les lignes visibles 150 ms après la fin du défilement. */
const SUBSCRIPTION_DELAY_MS = 150;
const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)] md:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.5fr)] lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,0.6fr)] items-center gap-3 px-4";
const NO_QUOTE = <span className="text-text-muted">—</span>;
/**
 * En-têtes, chacun avec sa bulle du glossaire central (EXT-08) ; 4 colonnes cachées sur mobile, le
 * secteur et la devise sur tablette (relecture à 768 px, EXT-43 : les titres se chevauchaient).
 */
const HEADERS: { label: string; code: GlossaryCode; className: string; column: SortColumn }[] = [
  { label: "Instrument", code: "instrument", className: "flex", column: "NAME" },
  {
    label: "Dernier cours",
    code: "last-price",
    className: "flex justify-end",
    column: "LAST_PRICE",
  },
  {
    label: "Variation",
    code: "price-change",
    className: "hidden justify-end md:flex",
    column: "DAY_CHANGE",
  },
  { label: "Place de cotation", code: "exchange", className: "hidden md:flex", column: "MARKET" },
  { label: "Secteur", code: "sector", className: "hidden lg:flex", column: "SECTOR" },
  { label: "Devise", code: "quote-currency", className: "hidden lg:flex", column: "CURRENCY" },
];

interface RowProps {
  instrument: InstrumentSummary;
  live: LiveQuote | undefined;
  market: MarketResponse | undefined;
  feedStatus: MarketStatusResponse | null;
  timezone: string;
}

/** Une ligne : nom et symbole, dernier cours en direct, variation, place et son état, secteur. */
const InstrumentRow = memo(function InstrumentRow({
  instrument,
  live,
  market,
  feedStatus,
  timezone,
}: RowProps) {
  return (
    <>
      <span role="cell" className="flex min-w-0 items-center gap-3">
        <InstrumentLogo
          logoUrl={instrument.logoUrl}
          name={instrument.name}
          symbol={instrument.symbol}
          size="row"
        />
        <span className="flex min-w-0 flex-col">
          <Link
            to={`/markets/${instrument.symbol}`}
            className="truncate font-medium text-text hover:text-accent-text"
          >
            {/* Le nom glisse jusqu'au titre de la fiche (élément partagé, docs/02 §8 bis) */}
            <ViewTransition name={instrumentTransitionName(instrument.symbol)}>
              <span>{instrument.name}</span>
            </ViewTransition>
          </Link>
          <span className="flex items-center gap-2">
            <span className="font-numeric text-sm text-text-muted">{instrument.symbol}</span>
            {!instrument.isTradable && <NonTradableBadge />}
          </span>
        </span>
      </span>
      <span role="cell" className="flex min-w-0 flex-col items-end gap-0.5 text-right">
        {live === undefined ? (
          NO_QUOTE
        ) : (
          <>
            <LivePrice live={live} tickSize={instrument.tickSize} />
            <span className="flex max-w-full min-w-0 items-center gap-1 text-sm whitespace-nowrap text-text-muted">
              <QuoteSourceMark
                source={live.quote.source}
                provider={instrument.quoteProvider}
                platformSource={feedStatus?.source}
              />
              <span className="min-w-0 truncate">
                {quoteFreshness(instrument, live.quote, feedStatus?.realDelayed, timezone).short}
              </span>
            </span>
            <span className="md:hidden">
              <PriceChange quote={live.quote} />
            </span>
          </>
        )}
      </span>
      <span role="cell" className="hidden text-right md:block">
        {live === undefined ? NO_QUOTE : <PriceChange quote={live.quote} />}
      </span>
      <span role="cell" className="hidden min-w-0 flex-col items-start gap-1 md:flex">
        <span className="max-w-full text-sm break-words">
          {market?.name ?? instrument.marketCode}
        </span>
        {market !== undefined && <SessionStateBadge state={market.sessionState} />}
      </span>
      <span role="cell" className="hidden text-sm leading-normal text-text-muted lg:block">
        {instrument.sectorLabel ?? ASSET_CLASS_LABELS[instrument.assetClass].singular}
      </span>
      <span role="cell" className="hidden font-numeric text-sm lg:block">
        {instrument.currency}
      </span>
    </>
  );
});

interface InstrumentListProps {
  /** Première page en chargement : le cadre est dessiné, ses lignes attendent. */
  isLoading: boolean;
  instruments: InstrumentSummary[];
  totalCount: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onNeedMore: () => void;
  marketsByCode: Map<string, MarketResponse>;
  feedStatus: MarketStatusResponse | null;
  sort: CatalogueSort | null;
  onSortChange: (sort: CatalogueSort | null) => void;
}

/**
 * Liste des instruments, virtuelle (ADR-016 D9) : seules les lignes à l'écran existent (lignes de
 * hauteur fixe, `useFixedRowWindow`), quel que
 * soit le nombre d'instruments ; la page suivante arrive à l'approche de la fin ; seules les
 * lignes visibles suivent leurs cotations en direct. Structure de tableau pour les lecteurs
 * d'écran (rôles et numéros de ligne).
 */
export function InstrumentList({
  isLoading,
  instruments,
  totalCount,
  hasNextPage,
  isFetchingNextPage,
  onNeedMore,
  marketsByCode,
  feedStatus,
  sort,
  onSortChange,
}: InstrumentListProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const listBody = useRef<HTMLDivElement>(null);
  const rowCount = isLoading ? LOADING_ROWS : instruments.length + (hasNextPage ? 1 : 0);
  const { first, last, totalHeight } = useFixedRowWindow(
    listBody,
    rowCount,
    ROW_HEIGHT_PX,
    OVERSCAN,
  );
  const rows = Array.from({ length: last - first }, (_, offset) => first + offset);
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && last >= instruments.length - LOAD_AHEAD_ROWS) {
      onNeedMore();
    }
  }, [hasNextPage, isFetchingNextPage, last, instruments.length, onNeedMore]);
  const visibleSymbols = rows
    .map((index) => instruments[index]?.symbol)
    .filter((symbol): symbol is string => symbol !== undefined);
  const followed = useDebouncedValue(visibleSymbols.join(","), SUBSCRIPTION_DELAY_MS);
  // Cotations appliquées sans useDeferredValue : React anime les <ViewTransition> des lignes à
  // chaque mise à jour différée ; pendant le défilement, la transition figeait la liste 4 s puis
  // s'interrompait. Seules les ~16 lignes dessinées se mettent à jour, chacune mémoïsée.
  const { quotes } = useLiveQuotes(followed === "" ? [] : followed.split(","));
  return (
    <div className="rounded-card surface-glass border">
      {/* Un tableau ne contient que des lignes : le compte affiché vient après lui */}
      <div
        role="table"
        aria-label="Instruments"
        aria-rowcount={totalCount + 1}
        aria-busy={isLoading}
      >
        <div
          role="row"
          aria-rowindex={1}
          // Les titres restent lisibles sous la barre de filtres, qui colle aussi sur grand écran
          className={`${COLUMNS} sticky top-0 z-10 min-h-10 rounded-t-card border-b border-border bg-surface-1 text-sm font-medium text-text-muted xl:top-[4.25rem]`}
        >
          {HEADERS.map((header) => (
            <span
              key={header.code}
              role="columnheader"
              aria-sort={ariaSortOf(sort, header.column)}
              className={`items-center gap-1 ${header.className}`}
            >
              <SortHeader
                label={header.label}
                column={header.column}
                sort={sort}
                onChange={onSortChange}
              />
              <InfoBubble code={header.code} label={header.label} />
            </span>
          ))}
        </div>
        <div ref={listBody} role="rowgroup">
          <div className="relative w-full" style={{ height: totalHeight }}>
            {rows.map((index) => {
              const instrument = instruments[index];
              return (
                <div
                  key={instrument?.symbol ?? `attente-${String(index)}`}
                  role="row"
                  aria-rowindex={index + 2}
                  className={`${COLUMNS} absolute inset-x-0 top-0 border-b border-border`}
                  style={{
                    height: ROW_HEIGHT_PX,
                    transform: `translateY(${String(index * ROW_HEIGHT_PX)}px)`,
                  }}
                >
                  {instrument === undefined ? (
                    <div role="cell" className="col-span-full">
                      <Skeleton className="h-8 w-full" />
                    </div>
                  ) : (
                    <InstrumentRow
                      instrument={instrument}
                      live={quotes[instrument.symbol]}
                      market={marketsByCode.get(instrument.marketCode)}
                      feedStatus={feedStatus}
                      timezone={timezone}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="border-t border-border px-4 py-2 text-xs text-text-muted" aria-live="polite">
        {isLoading
          ? "Chargement des instruments…"
          : `${formatNumber(String(instruments.length), 0)} ${instruments.length > 1 ? "affichés" : "affiché"} sur ${formatNumber(String(totalCount), 0)}${isFetchingNextPage ? " · chargement de la suite…" : ""}`}
      </p>
    </div>
  );
}
