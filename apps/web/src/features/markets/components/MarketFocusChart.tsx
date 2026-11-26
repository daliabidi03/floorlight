import { LineChart } from "lucide-react";
import { useState } from "react";

import type { InstrumentSummary, Timeframe } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";

import { useInstrumentChart } from "../hooks/useInstrumentChart";
import { formatBarTime, periodFiguresOf, visibleBarsOf } from "../utils/chart-data";
import { formatPrice } from "../utils/price-format";
import { DEFAULT_TIMEFRAME, TIMEFRAMES, timeframeChoice } from "../utils/timeframes";
import { PriceChart } from "./PriceChart";
import { SourcesLine } from "./SourcesLine";
import { priceUnitNameOf, priceUnitOf } from "../utils/price-unit";

/** Le graphique d'un instrument choisi : son cours en ligne, à l'unité de temps choisie. */
function FocusChart({ instrument }: { instrument: InstrumentSummary }) {
  const [timeframe, setTimeframe] = useState<Timeframe>(DEFAULT_TIMEFRAME);
  const timezone = usePreferencesStore((state) => state.timezone);
  const chart = useInstrumentChart(instrument.symbol, timeframe);
  const choice = timeframeChoice(timeframe);
  const problem = chart.error === null ? null : toProblem(chart.error);
  const shown = visibleBarsOf(chart.bars, null, choice.visible);
  const figures = periodFiguresOf(shown);
  const price = (value: number) =>
    `${formatPrice(String(value), instrument.tickSize)} ${priceUnitOf(instrument)}`;
  const first = shown[0];
  const last = shown.at(-1);
  const period =
    first === undefined || last === undefined
      ? ""
      : `du ${formatBarTime(first.time, timeframe, timezone)} au ${formatBarTime(last.time, timeframe, timezone)}`;
  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        label="Unité de temps"
        value={timeframe}
        options={TIMEFRAMES.map((item) => ({
          value: item.value,
          label: item.label,
          accessibleName: item.name,
        }))}
        onChange={setTimeframe}
      />
      <p className="text-sm text-text-muted">
        Clôtures en {priceUnitNameOf(instrument)}, unité de temps {choice.name}
        {period === "" ? "" : `, ${period}`}.
      </p>
      {chart.isLoading && (
        <div aria-busy="true">
          <CandleSkeleton className="h-[360px] w-full" />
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
          description="Choisissez « 1 j » : les bougies plus courtes n'existent que pendant la séance de l'instrument."
        />
      )}
      {chart.bars.length > 0 && (
        <PriceChart
          bars={chart.bars}
          chartType="line"
          timeframe={timeframe}
          tickSize={instrument.tickSize}
          timezone={timezone}
          visibleBars={choice.visible}
          description={`Graphique en ligne du cours de ${instrument.name}, en ${priceUnitNameOf(instrument)}, une bougie par ${choice.name}${period === "" ? "" : `, ${period}`}.`}
        />
      )}
      {figures !== null && (
        // Les chiffres de la période affichée (F-ANA-12) : ceux des bougies du graphique
        <dl
          aria-label="Chiffres de la période"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-4"
        >
          {[
            { label: "Dernière clôture", value: price(figures.lastClose) },
            { label: "Plus haut", value: price(figures.highest) },
            { label: "Plus bas", value: price(figures.lowest) },
          ].map((item) => (
            <div key={item.label} className="flex flex-col gap-1 bg-surface-1 px-4 py-3">
              <dt className="text-xs text-text-muted">{item.label}</dt>
              <dd className="font-numeric text-sm text-text">{item.value}</dd>
            </div>
          ))}
          <div className="flex flex-col gap-1 bg-surface-1 px-4 py-3">
            <dt className="text-xs text-text-muted">Variation</dt>
            <dd className="text-sm">
              <ChangeValue ratio={figures.simpleReturn} />
            </dd>
          </div>
        </dl>
      )}
      <SourcesLine sources={chart.sources} timezone={timezone} isCompact />
    </div>
  );
}

/**
 * Évolution du cours (EXT-226), sous le catalogue : un instrument suivi ou un indice, choisi dans
 * une liste, et son cours aux unités de temps du graphique de la fiche (UI-07), infobulles
 * comprises. Le catalogue est déjà chargé : seules les bougies sont demandées.
 */
export function MarketFocusChart({ choices }: { choices: readonly InstrumentSummary[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const instrument = choices.find((item) => item.symbol === picked) ?? choices[0];
  return (
    <Card
      title="Évolution du cours"
      icon={<LineChart size={18} />}
      className="h-full"
      actions={
        instrument !== undefined && (
          <SelectField
            label="Instrument affiché"
            value={instrument.symbol}
            options={choices.map((item) => ({
              value: item.symbol,
              label: `${item.name} (${item.symbol})`,
            }))}
            onChange={(event) => {
              setPicked(event.target.value);
            }}
            className="min-w-0 sm:w-64"
          />
        )
      }
    >
      {instrument === undefined ? (
        <EmptyState
          title="Aucun indice au catalogue"
          description="Suivez un instrument depuis sa fiche : son cours s'affichera ici."
        />
      ) : (
        <FocusChart key={instrument.symbol} instrument={instrument} />
      )}
    </Card>
  );
}
