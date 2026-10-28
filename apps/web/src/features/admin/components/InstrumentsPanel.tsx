import { useState } from "react";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPrice } from "@/features/markets/utils/price-format";
import type { AdminInstrumentResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useManagedInstruments } from "../hooks/useManagedInstruments";
import { filterManagedInstruments, termsSummary } from "../utils/instrument-admin";
import { STATUS_FILTER_OPTIONS, type StatusFilter } from "../utils/status-filter";
import { InstrumentCreateModal } from "./InstrumentCreateModal";
import { InstrumentEditModal } from "./InstrumentEditModal";
import { InstrumentStatusButton } from "./InstrumentStatusButton";

/** Tout le catalogue tient sur une page, comme l'écran Marchés : 21 instruments. */
const PAGE_SIZE = 25;

/**
 * Instruments du catalogue (ADM-02) : recherche, ajout, modification, archivage. Un instrument
 * archivé n'est plus coté ni affiché ; rien n'est supprimé.
 */
export function InstrumentsPanel() {
  const { data, isLoading, error, retry } = useManagedInstruments();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (error !== null || data === null) {
    const problem = toProblem(error);
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }

  const marketNames = new Map(
    data.markets.flatMap((item) => item.markets.map((market) => [market.code, market.name])),
  );
  const columns: DataTableColumn<AdminInstrumentResponse>[] = [
    {
      key: "instrument",
      header: "Instrument",
      sortValue: (item) => item.name,
      render: (item) => (
        <span className="flex flex-col">
          <span className="font-medium text-text">{item.name}</span>
          <span className="font-numeric text-xs text-text-muted">
            {item.symbol} · {ASSET_CLASS_LABELS[item.assetClass].singular}
          </span>
        </span>
      ),
    },
    {
      key: "market",
      header: "Place",
      sortValue: (item) => marketNames.get(item.marketCode) ?? item.marketCode,
      render: (item) => (
        <span className="flex flex-col">
          <span>{marketNames.get(item.marketCode) ?? item.marketCode}</span>
          <span className="font-numeric text-xs text-text-muted">{item.currency}</span>
        </span>
      ),
    },
    {
      key: "terms",
      header: "Caractéristiques",
      render: (item) => termsSummary(item),
    },
    {
      key: "price",
      header: "Prix de départ",
      isNumeric: true,
      render: (item) => (
        <span className="whitespace-nowrap">
          {formatPrice(item.referencePrice, item.tickSize)} {item.currency}
        </span>
      ),
    },
    {
      key: "provider",
      header: "Chez Yahoo",
      render: (item) =>
        item.historySymbol === null ? (
          <span className="text-text-muted">—</span>
        ) : (
          <span className="font-numeric">{item.historySymbol}</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (item) => (
        <span className="flex flex-wrap gap-2">
          {item.isActive && <InstrumentEditModal instrument={item} />}
          <InstrumentStatusButton instrument={item} />
        </span>
      ),
    },
  ];
  const shown = filterManagedInstruments(data.instruments, query, status);

  return (
    <Card title="Instruments">
      <p className="mb-4 text-sm text-text-muted">
        Un instrument ajouté est coté dans la seconde, avec le modèle de prix de sa classe et 5 ans
        d'historique synthétique. Un instrument archivé n'est plus coté ni affiché.
      </p>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full max-w-xs">
            <TextField
              label="Rechercher un instrument"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder="Symbole ou nom : KO, Airbus…"
            />
          </div>
          <SegmentedControl
            label="État des instruments"
            value={status}
            options={STATUS_FILTER_OPTIONS}
            onChange={setStatus}
          />
        </div>
        <InstrumentCreateModal markets={data.markets} pairCurrencies={data.pairCurrencies} />
      </div>
      <DataTable
        caption="Instruments du catalogue"
        columns={columns}
        rows={shown}
        getRowId={(item) => item.symbol}
        pageSize={PAGE_SIZE}
        emptyState={
          <EmptyState
            title="Aucun instrument ne correspond"
            description="Essayez un autre mot, ou affichez tous les instruments, archivés compris."
          />
        }
      />
    </Card>
  );
}
