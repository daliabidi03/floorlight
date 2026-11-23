import { lazy, Suspense } from "react";

import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { countOf, formatDate } from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";

import { BUY_MARK, SELL_MARK, useAgentDecisionChart } from "../hooks/useAgentDecisionChart";
import { positionChanges } from "../utils/agent-text";

// Lightweight Charts à la demande (EXT-233) : dans le paquet de la page, il retardait tout son
// premier affichage (Lighthouse téléphone : LCP 1,9 → 3,9 s)
/** Le graphique au centre du terminal (EXT-236) : plus haut que les 360 px d'une fiche instrument. */
const DECISIONS_CHART_HEIGHT = 460;

const PriceChart = lazy(async () => ({
  default: (await import("@/features/markets/components/PriceChart")).PriceChart,
}));

/**
 * Le cours de l'instrument pendant le test de l'agent, et ses décisions (EXT-233, d'après la zone
 * centrale d'un terminal) : bougies d'un jour et volume du moteur de marché, une flèche et une
 * lettre (A sous la bougie, V au-dessus) à chaque séance où l'agent change de position. La lettre
 * dit la décision : jamais la couleur seule.
 */
export function AgentDecisionsChartCard({ run }: { run: AgentRunResponse }) {
  const chart = useAgentDecisionChart(run);
  const timezone = usePreferencesStore((state) => state.timezone);
  const period = `du ${formatDate(run.testFirstDay)} au ${formatDate(run.testLastDay)}`;
  const changes = positionChanges(run.decisions).length;
  return (
    <Card isPanel title="Cours et décisions" headingLevel={2}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-text-muted">
          {run.symbol}, {period} ·{" "}
          {countOf(changes, "changement de position", "changements de position")}
        </p>
        {chart.isLoading && (
          <div aria-busy="true">
            <CandleSkeleton className="h-[460px] w-full" />
          </div>
        )}
        {!chart.isLoading && chart.hasError && (
          <ErrorState
            message="Le cours de cet instrument est indisponible pour le moment."
            onRetry={chart.retry}
          />
        )}
        {!chart.isLoading && !chart.hasError && chart.bars.length === 0 && (
          <EmptyState
            isCompact
            title="Aucune bougie sur la période de test"
            description="Le moteur de marché ne garde plus les séances de cette période."
          />
        )}
        {chart.bars.length > 0 && chart.instrument !== null && (
          <>
            <Suspense
              fallback={
                <div aria-busy="true">
                  <CandleSkeleton className="h-[460px] w-full" />
                </div>
              }
            >
              <PriceChart
                bars={chart.bars}
                chartType="candles"
                timeframe="D1"
                tickSize={chart.instrument.tickSize}
                timezone={timezone}
                visibleBars={chart.bars.length}
                markers={chart.markers}
                priceHeight={DECISIONS_CHART_HEIGHT}
                description={`Graphique en chandeliers du cours de ${chart.instrument.name}, une bougie par jour, ${period}, avec les décisions de l'agent.`}
              />
            </Suspense>
            <p className="text-xs text-text-muted">
              <span aria-hidden="true">▲</span> {BUY_MARK} : achat ·{" "}
              <span aria-hidden="true">▼</span> {SELL_MARK} : vente
            </p>
            <SourcesLine sources={chart.sources} timezone={timezone} isCompact />
          </>
        )}
      </div>
    </Card>
  );
}
