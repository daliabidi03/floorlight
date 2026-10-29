import { memo, ViewTransition } from "react";
import { Link } from "react-router";

import type {
  InstrumentSummary,
  MarketResponse,
  MarketStatusResponse,
} from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import type { LiveQuote } from "../api/quote-store";
import { LivePrice } from "./LivePrice";
import { NonTradableBadge } from "./NonTradableBadge";
import { quoteFreshness } from "../utils/quote-freshness";
import { instrumentTransitionName } from "../utils/view-transition";
import { PriceChange } from "./PriceChange";
import { QuoteSourceMark } from "./QuoteSourceMark";
import { SessionStateBadge } from "./SessionStateBadge";

interface InstrumentsTableProps {
  caption: string;
  instruments: InstrumentSummary[];
  marketsByCode: Map<string, MarketResponse>;
  quotes: Record<string, LiveQuote>;
  /** État du fil : origine des prix de la plateforme et santé des fournisseurs. */
  feedStatus: MarketStatusResponse | null;
}

const NO_QUOTE = <span className="text-text-muted">—</span>;

/** 25 lignes par page : le catalogue compte plus de 60 instruments. */
const PAGE_SIZE = 25;

/** Liste d'instruments : nom, symbole, dernier cours en direct, variation, place et son état, devise. */
export const InstrumentsTable = memo(function InstrumentsTable({
  caption,
  instruments,
  marketsByCode,
  quotes,
  feedStatus,
}: InstrumentsTableProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const columns: DataTableColumn<InstrumentSummary>[] = [
    {
      key: "instrument",
      header: "Instrument",
      glossaryCode: "instrument",
      sortValue: (instrument) => instrument.name,
      render: (instrument) => (
        <Link
          to={`/markets/${instrument.symbol}`}
          className="flex flex-col font-medium text-text hover:text-accent-text"
        >
          {/* Le nom glisse jusqu'au titre de la fiche (élément partagé, docs/02 §8 bis) */}
          <ViewTransition name={instrumentTransitionName(instrument.symbol)}>
            <span>{instrument.name}</span>
          </ViewTransition>
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-numeric text-xs text-text-muted">{instrument.symbol}</span>
            {!instrument.isTradable && <NonTradableBadge />}
          </span>
        </Link>
      ),
    },
    {
      key: "price",
      header: "Dernier cours",
      glossaryCode: "last-price",
      isNumeric: true,
      render: (instrument) => {
        const live = quotes[instrument.symbol];
        return live === undefined ? (
          NO_QUOTE
        ) : (
          <span className="flex flex-col items-end gap-1">
            <LivePrice live={live} tickSize={instrument.tickSize} />
            <QuoteSourceMark source={live.quote.source} platformSource={feedStatus?.source} />
            <span className="text-xs whitespace-nowrap text-text-muted">
              {quoteFreshness(instrument, live.quote, feedStatus?.realDelayed, timezone).short}
            </span>
          </span>
        );
      },
    },
    {
      key: "change",
      header: "Variation",
      glossaryCode: "price-change",
      isNumeric: true,
      sortValue: (instrument) => Number(quotes[instrument.symbol]?.quote.changeRatio ?? 0),
      render: (instrument) => {
        const live = quotes[instrument.symbol];
        return live === undefined ? NO_QUOTE : <PriceChange quote={live.quote} />;
      },
    },
    {
      key: "market",
      header: "Place de cotation",
      glossaryCode: "exchange",
      sortValue: (instrument) => marketsByCode.get(instrument.marketCode)?.name ?? "",
      render: (instrument) => {
        const market = marketsByCode.get(instrument.marketCode);
        return (
          <span className="flex flex-col items-start gap-1">
            <span>{market?.name ?? instrument.marketCode}</span>
            {market !== undefined && <SessionStateBadge state={market.sessionState} />}
          </span>
        );
      },
    },
    {
      key: "currency",
      header: "Devise",
      glossaryCode: "quote-currency",
      sortValue: (instrument) => instrument.currency,
      render: (instrument) => <span className="font-numeric">{instrument.currency}</span>,
    },
  ];
  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={instruments}
      getRowId={(instrument) => instrument.symbol}
      pageSize={PAGE_SIZE}
      emptyState={
        <EmptyState
          title="Aucun instrument ne correspond"
          description="Essayez un autre mot : un symbole (KO, EURUSD) ou un nom (Airbus, pétrole)."
        />
      }
    />
  );
});
