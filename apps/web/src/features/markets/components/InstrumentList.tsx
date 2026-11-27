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
import { useMediaQuery } from "@/shared/lib/use-media-query";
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
import { priceUnitOf } from "../utils/price-unit";

/**
 * Hauteur fixe d'une ligne : la liste virtuelle place chaque ligne sans la mesurer. Ligne compacte
 * dès la tablette (EXT-226) : un nom de place sur deux lignes et son état ; sur un téléphone, la
 * variation passe sous le cours : 76 px.
 */
// Une ligne d'un seul étage dès que la liste a la place (EXT-242, B.4 : au moins 10 lignes
// visibles à 1 366 × 768) ; deux étages au téléphone
const ROW_HEIGHT_PX = 36;
const PHONE_ROW_HEIGHT_PX = 76;
const TABLET_QUERY = "(min-width: 768px)";
/** Lignes dessinées au-delà de l'écran, pour un défilement sans blanc. */
const OVERSCAN = 8;
/** La page suivante est demandée quand il reste moins de 20 lignes chargées sous l'écran. */
const LOAD_AHEAD_ROWS = 20;
/** Lignes d'attente pendant le chargement de la première page : le cadre a déjà sa taille. */
const LOADING_ROWS = 8;
/** Les cotations suivent les lignes visibles 150 ms après la fin du défilement. */
const SUBSCRIPTION_DELAY_MS = 150;
/**
 * Les colonnes suivent la largeur de la liste, pas celle de l'écran (EXT-226) : dans ses 8 colonnes
 * sur 12, la liste est plus étroite que l'écran. Deux colonnes sous 32rem, quatre ensuite, le
 * secteur dès 40rem, la devise dans sa colonne dès 52rem (avant, elle suit le cours). Chaque
 * en-tête garde la place de son libellé, de son tri et de sa bulle ⓘ : aucune cible de moins de
 * 24 px (WCAG 2.5.8).
 */
const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)] @lg:grid-cols-[minmax(0,1.6fr)_7.5rem_minmax(0,1.2fr)_7rem] @[48rem]:grid-cols-[minmax(0,1.6fr)_7.5rem_minmax(0,1.3fr)_7rem_minmax(0,1.3fr)] @[60rem]:grid-cols-[minmax(0,1.6fr)_7.5rem_minmax(0,1.3fr)_7rem_minmax(0,1.3fr)_minmax(0,1.1fr)] items-center gap-3 px-4";
const NO_QUOTE = <span className="text-text-muted">—</span>;
/**
 * En-têtes, chacun avec sa bulle du glossaire central (EXT-08) ; 4 colonnes cachées sur mobile, le
 * secteur et la devise sur tablette (relecture à 768 px, EXT-43 : les titres se chevauchaient).
 */
const HEADERS: {
  label: string;
  code: GlossaryCode;
  className: string;
  column: SortColumn | null;
}[] = [
  { label: "Instrument", code: "instrument", className: "flex", column: "NAME" },
  {
    label: "Dernier cours",
    code: "last-price",
    className: "flex justify-end",
    column: "LAST_PRICE",
  },
  // La source et son délai, dans leur colonne : jamais dans une bulle seule (EXT-242)
  { label: "Source", code: "data-mode", className: "hidden @lg:flex", column: null },
  {
    label: "Variation",
    code: "price-change",
    className: "hidden justify-end @lg:flex",
    column: "DAY_CHANGE",
  },
  {
    label: "Place de cotation",
    code: "exchange",
    className: "hidden @[48rem]:flex",
    column: "MARKET",
  },
  { label: "Secteur", code: "sector", className: "hidden @[60rem]:flex", column: "SECTOR" },
];

interface RowProps {
  instrument: InstrumentSummary;
  live: LiveQuote | undefined;
  market: MarketResponse | undefined;
  feedStatus: MarketStatusResponse | null;
  timezone: string;
}

/**
 * Une ligne : nom et symbole, dernier cours en direct et son unité, source et délai, variation,
 * place et son état, secteur ; sur un seul étage de 36 px dès que la liste a la place (EXT-242).
 */
const InstrumentRow = memo(function InstrumentRow({
  instrument,
  live,
  market,
  feedStatus,
  timezone,
}: RowProps) {
  const freshness =
    live === undefined
      ? null
      : quoteFreshness(instrument, live.quote, feedStatus?.realDelayed, timezone).short;
  const source =
    live === undefined ? null : (
      <>
        <QuoteSourceMark
          source={live.quote.source}
          provider={instrument.quoteProvider}
          platformSource={feedStatus?.source}
        />
        <span className="min-w-0 truncate">{freshness}</span>
      </>
    );
  return (
    <>
      <span role="cell" className="flex min-w-0 items-center gap-3 @lg:gap-2">
        <InstrumentLogo
          logoUrl={instrument.logoUrl}
          name={instrument.name}
          symbol={instrument.symbol}
          size="inline"
          isPaced
        />
        {/* Sur une ligne dès que la liste a la place : le nom, puis le symbole */}
        <span className="flex min-w-0 flex-col @lg:flex-row @lg:items-baseline @lg:gap-2">
          <Link
            to={`/markets/${instrument.symbol}`}
            // 24 px de haut au moins : une cible tactile dans une ligne de 36 px (WCAG 2.5.8)
            className="block min-w-0 truncate leading-6 font-medium text-text hover:text-accent-text"
          >
            {/* Le nom glisse jusqu'au titre de la fiche (élément partagé, docs/02 §8 bis) */}
            <ViewTransition name={instrumentTransitionName(instrument.symbol)}>
              <span>{instrument.name}</span>
            </ViewTransition>
          </Link>
          <span className="flex shrink-0 items-center gap-2">
            <span className="font-numeric text-sm text-text-muted @lg:text-xs">
              {instrument.symbol}
            </span>
            {!instrument.isTradable && <NonTradableBadge />}
          </span>
        </span>
      </span>
      <span role="cell" className="flex min-w-0 flex-col items-end gap-0.5 text-right">
        {live === undefined ? (
          // Sans cours, l'unité reste dite : la colonne « Devise » n'existe plus (EXT-242)
          <span className="whitespace-nowrap">
            {NO_QUOTE}{" "}
            <span className="font-numeric text-xs text-text-muted">{priceUnitOf(instrument)}</span>
          </span>
        ) : (
          <>
            <span className="whitespace-nowrap">
              <LivePrice live={live} tickSize={instrument.tickSize} />{" "}
              {/* L'unité suit toujours le cours : un indice en points, sinon sa devise */}
              <span className="font-numeric text-xs text-text-muted">
                {priceUnitOf(instrument)}
              </span>
            </span>
            {/* Au téléphone, la source et la variation sous le cours */}
            <span className="flex max-w-full min-w-0 items-center gap-1 text-sm whitespace-nowrap text-text-muted @lg:hidden">
              {source}
            </span>
            <span className="@lg:hidden">
              <PriceChange quote={live.quote} />
            </span>
          </>
        )}
      </span>
      <span
        role="cell"
        className="hidden min-w-0 items-center gap-1 text-sm whitespace-nowrap text-text-muted @lg:flex"
      >
        {source ?? NO_QUOTE}
      </span>
      <span role="cell" className="hidden text-right text-sm @lg:block">
        {live === undefined ? NO_QUOTE : <PriceChange quote={live.quote} />}
      </span>
      {/* La place en entier, sur deux lignes au plus, jamais coupée (règle n° 1) ; son état de
          séance quand la liste a la place : il est le même pour toutes les valeurs de la place,
          et la barre du haut, la fiche de la place et celle de l'instrument le disent (EXT-242) */}
      <span role="cell" className="hidden min-w-0 items-center gap-2 @[48rem]:flex">
        <span className="min-w-0 text-xs leading-tight break-words">
          {market?.name ?? instrument.marketCode}
        </span>
        {market !== undefined && (
          <span className="hidden shrink-0 @[60rem]:inline-flex">
            <SessionStateBadge state={market.sessionState} />
          </span>
        )}
      </span>
      <span role="cell" className="hidden min-w-0 truncate text-sm text-text-muted @[60rem]:block">
        {instrument.sectorLabel ?? ASSET_CLASS_LABELS[instrument.assetClass].singular}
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
  const scrollArea = useRef<HTMLDivElement>(null);
  const rowHeight = useMediaQuery(TABLET_QUERY) ? ROW_HEIGHT_PX : PHONE_ROW_HEIGHT_PX;
  const rowCount = isLoading ? LOADING_ROWS : instruments.length + (hasNextPage ? 1 : 0);
  const { first, last, totalHeight } = useFixedRowWindow(
    listBody,
    rowCount,
    rowHeight,
    OVERSCAN,
    scrollArea,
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
    <div className="@container rounded-card surface-glass border">
      {/* La liste défile dans son cadre (EXT-226) : ce qui la suit dans la page reste à portée */}
      <div
        ref={scrollArea}
        className="max-h-[55svh] overflow-y-auto rounded-t-card md:max-h-[min(37rem,70svh)]"
      >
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
            // Les titres restent en haut du cadre pendant le défilement
            className={`${COLUMNS} sticky top-0 z-10 min-h-10 rounded-t-card border-b border-border bg-surface-1 text-sm font-medium text-text-muted`}
          >
            {HEADERS.map((header) => (
              <span
                key={header.code}
                role="columnheader"
                aria-sort={header.column === null ? undefined : ariaSortOf(sort, header.column)}
                className={`items-center gap-1 ${header.className}`}
              >
                {header.column === null ? (
                  header.label
                ) : (
                  <SortHeader
                    label={header.label}
                    column={header.column}
                    sort={sort}
                    onChange={onSortChange}
                  />
                )}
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
                      height: rowHeight,
                      transform: `translateY(${String(index * rowHeight)}px)`,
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
      </div>
      <p className="border-t border-border px-4 py-2 text-xs text-text-muted" aria-live="polite">
        {isLoading
          ? "Chargement des instruments…"
          : // L'espace fine insécable de fr-FR n'a presque pas de largeur : l'espace insécable se voit
            `${formatNumber(String(instruments.length), 0)} ${instruments.length > 1 ? "affichés" : "affiché"} sur ${formatNumber(String(totalCount), 0)}${isFetchingNextPage ? " · chargement de la suite…" : ""}`.replaceAll(
              "\u202f",
              "\u00a0",
            )}
      </p>
    </div>
  );
}
