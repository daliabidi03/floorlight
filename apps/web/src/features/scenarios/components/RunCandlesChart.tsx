import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";

import { type ChartColors, readChartColors } from "@/features/markets/utils/chart-theme";
import { formatDate, formatNumber } from "@/shared/i18n/format";
import type {
  RunCandlesResponse,
  ScenarioRunResponse,
} from "@/shared/lib/api/generated/market-engine";
import { ChartCard } from "@/shared/ui/ChartCard";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useRunCandles } from "../hooks/useRunCandles";

const CHART_HEIGHT = 320;
const SECONDS_PER_DAY = 86_400;
const PRICE_DECIMALS = 2;

/** Un scénario inventé n'a pas de dates : la séance n devient un jour fictif, lu « S n ». */
function sessionTime(session: number): UTCTimestamp {
  return (session * SECONDS_PER_DAY) as UTCTimestamp;
}

function timeOf(item: RunCandlesResponse["sessions"][number]): Time {
  return item.day ?? sessionTime(item.session);
}

function sessionLabel(time: Time): string {
  if (typeof time === "string") {
    return formatDate(time);
  }
  return typeof time === "number" ? `S${String(time / SECONDS_PER_DAY)}` : "";
}

function layout(colors: ChartColors) {
  return {
    layout: {
      background: { type: ColorType.Solid, color: colors.background },
      textColor: colors.text,
      fontFamily: colors.font,
    },
    grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
  };
}

function candleColors(colors: ChartColors) {
  return {
    upColor: colors.gain,
    downColor: colors.loss,
    borderUpColor: colors.gain,
    borderDownColor: colors.loss,
    wickUpColor: colors.gain,
    wickDownColor: colors.loss,
  };
}

interface DrawnChart {
  chart: IChartApi;
  series: ISeriesApi<"Candlestick">;
  markers: ISeriesMarkersPluginApi<Time>;
}

function CandlesCanvas({
  candles,
  run,
  asset,
}: {
  candles: RunCandlesResponse;
  run: ScenarioRunResponse;
  asset: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const drawn = useRef<DrawnChart | null>(null);

  useEffect(() => {
    const element = container.current;
    if (element === null) {
      return undefined;
    }
    const colors = readChartColors();
    const chart = createChart(element, {
      height: CHART_HEIGHT,
      autoSize: true,
      // Sans logo sur le graphique : mention et lien exigés par la licence sur « Sources » (ADR-001)
      layout: { ...layout(colors).layout, attributionLogo: false },
      grid: layout(colors).grid,
      localization: { locale: "fr-FR", timeFormatter: sessionLabel },
      timeScale: { tickMarkFormatter: sessionLabel },
    });
    const series = chart.addSeries(CandlestickSeries, candleColors(colors));
    drawn.current = { chart, series, markers: createSeriesMarkers(series, []) };
    const themeObserver = new MutationObserver(() => {
      const next = readChartColors();
      chart.applyOptions(layout(next));
      series.applyOptions(candleColors(next));
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      themeObserver.disconnect();
      chart.remove();
      drawn.current = null;
    };
  }, []);

  useEffect(() => {
    const parts = drawn.current;
    if (parts === null) {
      return;
    }
    parts.series.setData(
      candles.sessions.flatMap((item) => {
        const candle = item.candles[asset];
        return candle === undefined
          ? []
          : [
              {
                time: timeOf(item),
                open: Number(candle.open),
                high: Number(candle.high),
                low: Number(candle.low),
                close: Number(candle.close),
              },
            ];
      }),
    );
    // Un repère au début de chaque phase : on voit où la nouvelle est tombée
    parts.markers.setMarkers(
      run.phases.flatMap((phase, index) => {
        const item = candles.sessions.find((session) => session.session === phase.firstSession);
        return item === undefined
          ? []
          : [
              {
                time: timeOf(item),
                position: "aboveBar" as const,
                shape: "arrowDown" as const,
                color: readChartColors().marker,
                text: `Phase ${String(index + 1)}`,
              },
            ];
      }),
    );
    parts.chart.timeScale().fitContent();
  }, [candles, run.phases, asset]);

  return <div ref={container} style={{ height: CHART_HEIGHT }} className="w-full" />;
}

/**
 * Les chandeliers japonais de la partie (EXT-82) : une bougie par séance jouée, pour l'actif choisi,
 * avec un repère à chaque phase. Vraies bougies pour une crise réelle, bougies calculées sinon.
 */
export function RunCandlesChart({ run }: { run: ScenarioRunResponse }) {
  const [asset, setAsset] = useState(run.scenario.assets[0]?.code ?? "");
  const { candles, problem, retry } = useRunCandles(run.id, run.step);
  const assetName = run.scenario.assets.find((item) => item.code === asset)?.name ?? asset;
  if (run.step === 0) {
    return null;
  }
  return (
    <ChartCard
      isContent
      title={`Les chandeliers de « ${assetName} »`}
      glossaryCode="candlestick"
      subtitle={
        candles === null
          ? "Une bougie par séance jouée, base 100 au départ."
          : `Une bougie par séance jouée, base 100 au départ. ${candles.method}`
      }
      actions={<DataBadge kind={candles?.isReal === true ? "historical" : "simulated"} />}
      dataTable={
        candles === null ? null : (
          <table className="w-full text-sm">
            <caption className="sr-only">Bougies de {assetName}, séance par séance</caption>
            <thead>
              <tr className="text-left text-text-muted">
                <th scope="col">Séance</th>
                <th scope="col">Ouverture</th>
                <th scope="col">Plus haut</th>
                <th scope="col">Plus bas</th>
                <th scope="col">Clôture</th>
              </tr>
            </thead>
            <tbody>
              {candles.sessions.map((item) => {
                const candle = item.candles[asset];
                return candle === undefined ? null : (
                  <tr key={item.session} className="font-numeric">
                    <th scope="row" className="text-left font-normal">
                      {item.day === null ? `Séance ${String(item.session)}` : formatDate(item.day)}
                    </th>
                    <td>{formatNumber(Number(candle.open), PRICE_DECIMALS)}</td>
                    <td>{formatNumber(Number(candle.high), PRICE_DECIMALS)}</td>
                    <td>{formatNumber(Number(candle.low), PRICE_DECIMALS)}</td>
                    <td>{formatNumber(Number(candle.close), PRICE_DECIMALS)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )
      }
    >
      <div className="flex flex-col gap-3">
        <SegmentedControl
          label="Actif"
          value={asset}
          options={run.scenario.assets.map((item) => ({ value: item.code, label: item.name }))}
          onChange={setAsset}
        />
        {problem !== null && (
          <ErrorState
            message={problem.detail}
            correlationId={problem.correlationId}
            onRetry={retry}
          />
        )}
        {candles === null && problem === null && <Skeleton className="h-80 w-full" />}
        {candles !== null && <CandlesCanvas candles={candles} run={run} asset={asset} />}
      </div>
    </ChartCard>
  );
}
