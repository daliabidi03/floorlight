import { useState } from "react";

import type {
  DataSourceResponse,
  InstrumentDetail,
  Timeframe,
} from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useInstrumentChart } from "../hooks/useInstrumentChart";
import { useInstrumentIndicators } from "../hooks/useInstrumentIndicators";
import { chartTakeaway, dataKindsOf, formatBarTime, visibleBarsOf } from "../utils/chart-data";
import { DEFAULT_TIMEFRAME, TIMEFRAMES, timeframeChoice } from "../utils/timeframes";
import { IndicatorLegend } from "./IndicatorLegend";
import { IndicatorPicker } from "./IndicatorPicker";
import { type ChartType, PriceChart, type VisibleRange } from "./PriceChart";

const CHART_TYPES = [
  { value: "candles" as const, label: "Chandeliers" },
  { value: "line" as const, label: "Ligne" },
];

function SourcesLine({ sources, timezone }: { sources: DataSourceResponse[]; timezone: string }) {
  if (sources.length === 0) {
    return null;
  }
  return (
    <ul
      aria-label="Sources des données"
      className="mt-3 flex flex-col gap-1 text-xs text-text-muted"
    >
      {sources.map((source) => (
        <li key={source.code}>
          <span className="font-medium text-text">
            {source.url === null ? (
              source.name
            ) : (
              <a href={source.url} target="_blank" rel="noreferrer" className="underline">
                {source.name}
              </a>
            )}
          </span>
          {source.retrievedAt !== null &&
            ` — récupéré le ${formatDateTime(source.retrievedAt, timezone)}`}
          {` — ${source.licence}`}
        </li>
      ))}
    </ul>
  );
}

/**
 * Graphique de la fiche actif (UI-07, ANA-01) : unité de temps de 1 minute à 1 mois, chandeliers
 * ou ligne, zoom, volumes, indicateurs techniques ; badge et source de chaque donnée (règle
 * d'or 6), ligne « À retenir ».
 */
export function InstrumentChartCard({ instrument }: { instrument: InstrumentDetail }) {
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
      title={`Cours de ${instrument.name}`}
      description={`En ${instrument.currency}, une bougie par ${choice.name}${period === "" ? "" : `, ${period}`}.`}
      actions={
        <div className="flex flex-wrap gap-2">
          {kinds.map((kind) => (
            <DataBadge key={kind} kind={kind} />
          ))}
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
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
        <SegmentedControl
          label="Type de graphique"
          value={chartType}
          options={CHART_TYPES}
          onChange={setChartType}
        />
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
      {chart.isLoading && <Skeleton className="h-[360px] w-full" />}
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
          description="Les bougies de moins d'un jour apparaissent dès que le marché de cet instrument cote : revenez pendant sa séance, ou choisissez « 1 j »."
        />
      )}
      {chart.bars.length > 0 && (
        <>
          <PriceChart
            bars={chart.bars}
            chartType={chartType}
            timeframe={timeframe}
            tickSize={instrument.tickSize}
            timezone={timezone}
            visibleBars={choice.visible}
            indicators={studies.indicators}
            description={`Graphique en ${chartType === "candles" ? "chandeliers" : "ligne"} du cours de ${instrument.name}, une bougie par ${choice.name}, ${period}.`}
            onVisibleRangeChange={setVisibleRange}
          />
          <TakeawayLine>
            {chartTakeaway(shown, timeframe, timezone, instrument.tickSize, instrument.currency)}
          </TakeawayLine>
        </>
      )}
      <SourcesLine sources={chart.sources} timezone={timezone} />
    </Card>
  );
}
