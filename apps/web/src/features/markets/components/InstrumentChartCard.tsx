import { type ReactNode, useState } from "react";

import type { InstrumentDetail, Timeframe } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useAnomalyMarkers } from "@/features/predictions/hooks/useAnomalyMarkers";

import { useInstrumentChart } from "../hooks/useInstrumentChart";
import { useInstrumentIndicators } from "../hooks/useInstrumentIndicators";
import { chartTakeaway, dataKindsOf, formatBarTime, visibleBarsOf } from "../utils/chart-data";
import type { ChartOrderLine } from "../utils/chart-orders";
import { DEFAULT_TIMEFRAME, TIMEFRAMES, isIntraday, timeframeChoice } from "../utils/timeframes";
import { IndicatorLegend } from "./IndicatorLegend";
import { IndicatorPicker } from "./IndicatorPicker";
import { type ChartType, PriceChart, type VisibleRange } from "./PriceChart";
import { SourcesLine } from "./SourcesLine";
import { priceUnitNameOf, priceUnitOf } from "../utils/price-unit";

const CHART_TYPES = [
  { value: "candles" as const, label: "Chandeliers" },
  { value: "line" as const, label: "Ligne" },
];

/**
 * Graphique de la fiche actif (UI-07, ANA-01) : unité de temps de 1 minute à 1 mois, chandeliers
 * ou ligne, zoom, volumes, indicateurs techniques ; badge et source de chaque donnée (règle
 * d'or 6), ligne « À retenir ».
 */
export function InstrumentChartCard({
  instrument,
  priceHeight = 360,
  orderLines,
  onPricePick,
  orderTools,
}: {
  instrument: InstrumentDetail;
  priceHeight?: number;
  /** Ordres en attente à tracer, et ce que fait un clic sur les prix : le Trader (EXT-244). */
  orderLines?: ChartOrderLine[];
  onPricePick?: (price: string) => void;
  /** Ce qui explique le clic, juste au-dessus du graphique. */
  orderTools?: ReactNode;
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>(DEFAULT_TIMEFRAME);
  const [chartType, setChartType] = useState<ChartType>("candles");
  const [visibleRange, setVisibleRange] = useState<VisibleRange | null>(null);
  const [specs, setSpecs] = useState<string[]>([]);
  const timezone = usePreferencesStore((state) => state.timezone);
  const chart = useInstrumentChart(instrument.symbol, timeframe);
  const studies = useInstrumentIndicators(instrument.symbol, timeframe, specs);
  const studiesProblem = studies.error === null ? null : toProblem(studies.error);
  const problem = chart.error === null ? null : toProblem(chart.error);
  const choice = timeframeChoice(timeframe);
  const markers = useAnomalyMarkers(instrument.symbol, timeframe, chart.bars);
  // Période et phrase « À retenir » : celles des bougies affichées (zoom, défilement compris)
  const shown = visibleBarsOf(chart.bars, visibleRange, choice.visible);
  const first = shown[0];
  const last = shown.at(-1);
  const period =
    first === undefined || last === undefined
      ? ""
      : `du ${formatBarTime(first.time, timeframe, timezone)} au ${formatBarTime(last.time, timeframe, timezone)}`;
  const kinds = dataKindsOf([
    ...chart.sources.map((source) => source.code),
    ...chart.bars.map((bar) => bar.source),
  ]);

  return (
    <Card
      // « Cours : Or », jamais « Cours de Or » : aucune élision à deviner (EXT-241, V-33)
      title={`Cours : ${instrument.name}`}
      description={`En ${priceUnitNameOf(instrument)}, une bougie par ${choice.name}${period === "" ? "" : `, ${period}`}.`}
      actions={
        <div className="flex flex-wrap gap-2">
          {kinds.map((kind) => (
            <DataBadge key={kind} kind={kind} />
          ))}
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-3 xl:[@media(max-height:800px)]:mb-2 xl:[@media(max-height:800px)]:gap-2">
        <span className="inline-flex items-center gap-1">
          <SegmentedControl
            label="Unité de temps"
            value={timeframe}
            options={TIMEFRAMES.map((item) => ({
              value: item.value,
              label: item.label,
              accessibleName: item.name,
            }))}
            onChange={(next) => {
              setTimeframe(next);
              setVisibleRange(null);
            }}
          />
          <InfoBubble code="timeframe" label="Unité de temps" />
        </span>
        <span className="inline-flex items-center gap-1">
          <SegmentedControl
            label="Type de graphique"
            value={chartType}
            options={CHART_TYPES}
            onChange={setChartType}
          />
          <InfoBubble code="candlestick" label="Chandeliers" />
        </span>
        <IndicatorPicker selected={specs} onChange={setSpecs} />
      </div>
      <IndicatorLegend
        indicators={studies.indicators}
        tickSize={instrument.tickSize}
        onRemove={(spec) => {
          setSpecs(specs.filter((item) => item !== spec));
        }}
      />
      {studiesProblem !== null && (
        <Notice tone="error" title="Indicateurs indisponibles">
          {studiesProblem.detail}
        </Notice>
      )}
      {chart.isLoading && (
        <div aria-busy="true" style={{ height: priceHeight }}>
          <CandleSkeleton className="h-full w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={chart.retry}
        />
      )}
      {!chart.isLoading && problem === null && chart.bars.length === 0 && (
        <EmptyState
          title="Aucune bougie pour cette unité de temps"
          description={
            isIntraday(timeframe)
              ? "Les bougies de moins d'un jour apparaissent dès que le marché de cet instrument cote : revenez pendant sa séance, ou choisissez « 1 j »."
              : "Pas encore de bougie : aucune journée de cet instrument n'est encore terminée sur cette période (en rejeu, la première journée est en cours)."
          }
        />
      )}
      {chart.bars.length > 0 && (
        <>
          {orderTools}
          <PriceChart
            {...(orderLines === undefined ? {} : { orderLines })}
            {...(onPricePick === undefined ? {} : { onPricePick })}
            priceHeight={priceHeight}
            bars={chart.bars}
            chartType={chartType}
            timeframe={timeframe}
            tickSize={instrument.tickSize}
            timezone={timezone}
            visibleBars={choice.visible}
            indicators={studies.indicators}
            markers={markers}
            description={`Graphique en ${chartType === "candles" ? "chandeliers" : "ligne"} du cours de ${instrument.name}, une bougie par ${choice.name}, ${period}.`}
            onVisibleRangeChange={setVisibleRange}
          />
          {markers.length > 0 && (
            <p className="text-sm text-text-muted">
              Les repères orange marquent les séances inhabituelles relevées par le z-score ou
              l'Isolation Forest.
            </p>
          )}
          <TakeawayLine>
            {chartTakeaway(
              shown,
              timeframe,
              timezone,
              instrument.tickSize,
              priceUnitOf(instrument),
            )}
          </TakeawayLine>
        </>
      )}
      <SourcesLine sources={chart.sources} timezone={timezone} isCompact />
    </Card>
  );
}
