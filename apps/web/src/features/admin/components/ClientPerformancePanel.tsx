import { useState } from "react";

import { countOf, formatClock, formatPercent } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import type { ClientPerformanceResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Pagination } from "@/shared/ui/Pagination";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import {
  STATISTICS_REFRESH_INTERVAL_MS,
  useClientPerformances,
} from "../hooks/useClientPerformances";
import { ClientPerformanceFiltersBar } from "./ClientPerformanceFiltersBar";
import { ClientPerformanceOverview } from "./ClientPerformanceOverview";
import { ClientPerformanceTable } from "./ClientPerformanceTable";
import { ClientPortfoliosModal } from "./ClientPortfoliosModal";

const MILLISECONDS_PER_SECOND = 1000;

/** Les clients et leurs performances (ADM-09) : vue d'ensemble, liste, portefeuilles d'un client. */
export function ClientPerformancePanel() {
  const performances = useClientPerformances();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [selected, setSelected] = useState<ClientPerformanceResponse | null>(null);
  const { overview, computedAt } = performances;
  return (
    <div className="flex flex-col gap-4">
      <ClientPerformanceFiltersBar onApply={performances.setFilters} />
      {performances.isLoading && (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {performances.error !== null && (
        <ErrorState
          message={toProblem(performances.error).detail}
          correlationId={toProblem(performances.error).correlationId}
          onRetry={performances.retry}
        />
      )}
      {!performances.isLoading && performances.error === null && overview !== null && (
        <>
          <ClientPerformanceOverview overview={overview} />
          {overview.withPortfolio > 0 && overview.medianReturn !== null && (
            <TakeawayLine>
              Sur {countOf(overview.withPortfolio, "client qui a", "clients qui ont")} un
              portefeuille, {overview.inProfit} {overview.inProfit < 2 ? "est" : "sont"} en gain et{" "}
              {overview.inLoss} en perte ; la moitié d'entre eux font au moins{" "}
              {formatPercent(overview.medianReturn, 2)} (le rendement médian).
            </TakeawayLine>
          )}
          <ClientPerformanceTable clients={performances.clients} onShowPortfolios={setSelected} />
          <Pagination
            page={performances.page}
            pageCount={performances.pageCount}
            totalCount={performances.totalCount}
            itemLabel="clients"
            onPageChange={performances.setPage}
          />
          {computedAt !== null && (
            <p className="text-xs text-text-muted">
              Calculé à {formatClock(computedAt, timezone)} au cours du moment, recalculé toutes les{" "}
              {STATISTICS_REFRESH_INTERVAL_MS / MILLISECONDS_PER_SECOND} secondes. Montants de tous
              les portefeuilles d'un client convertis en dollars au taux du moment, puis additionnés
              : rendement = gain total ÷ capital total.
            </p>
          )}
        </>
      )}
      <ClientPortfoliosModal
        client={selected}
        onClose={() => {
          setSelected(null);
        }}
      />
    </div>
  );
}
