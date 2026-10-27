import { Link } from "react-router";

import type { InstrumentSummary, MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { SessionStateBadge } from "./SessionStateBadge";

interface InstrumentsTableProps {
  caption: string;
  instruments: InstrumentSummary[];
  marketsByCode: Map<string, MarketResponse>;
}

/** Tous les instruments tiennent sur une page : 21 au catalogue. */
const PAGE_SIZE = 25;

/** Liste d'instruments : nom, symbole, place de cotation et son état, devise. */
export function InstrumentsTable({ caption, instruments, marketsByCode }: InstrumentsTableProps) {
  const columns: DataTableColumn<InstrumentSummary>[] = [
    {
      key: "instrument",
      header: "Instrument",
      sortValue: (instrument) => instrument.name,
      render: (instrument) => (
        <Link
          to={`/markets/${instrument.symbol}`}
          className="flex flex-col font-medium text-text hover:text-accent-text"
        >
          {instrument.name}
          <span className="font-numeric text-xs text-text-muted">{instrument.symbol}</span>
        </Link>
      ),
    },
    {
      key: "market",
      header: "Place de cotation",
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
}
