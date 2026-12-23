/**
 * Faux graphique des tests : jsdom ne dessine pas sur un canvas. Même interface que la partie de
 * lightweight-charts utilisée par PriceChart ; chaque appel est enregistré pour être vérifié.
 */

type LogicalRange = { from: number; to: number } | null;
type ClickListener = (event: { point: { x: number; y: number }; paneIndex: number }) => void;
type RangeListener = (range: LogicalRange) => void;

export interface FakeSeries {
  type: string;
  pane: number;
  options: Record<string, unknown>[];
  data: unknown[];
  updates: unknown[];
  /** Lignes horizontales (ex. seuils 30 et 70 du RSI) */
  priceLines: Record<string, unknown>[];
  /** Repères posés sur la série (séances inhabituelles) */
  markers: Record<string, unknown>[];
}

export interface FakeChart {
  options: Record<string, unknown>[];
  series: FakeSeries[];
  paneStretchFactors: number[];
  visibleRange: LogicalRange;
  isRemoved: boolean;
  /** Nombre d'appels à fitContent (tout l'historique visible) */
  fitCount: number;
  /** Un clic à cette hauteur : le faux graphique lit la hauteur comme un cours. */
  click: (y: number) => void;
}

export const fakeCharts: FakeChart[] = [];

/** Le dernier graphique créé (celui qui est affiché). */
export function currentChart(): FakeChart {
  const chart = fakeCharts.at(-1);
  if (chart === undefined) {
    throw new Error("Aucun graphique n'a été créé");
  }
  return chart;
}

export function resetFakeCharts(): void {
  fakeCharts.length = 0;
}

function fakeSeries(definition: { type: string }, options: unknown, pane: number) {
  const series: FakeSeries = {
    type: definition.type,
    pane,
    options: [options as Record<string, unknown>],
    data: [],
    updates: [],
    priceLines: [],
    markers: [],
  };
  return {
    record: series,
    api: {
      record: series,
      setData: (data: unknown[]) => {
        series.data = data;
      },
      update: (bar: unknown) => {
        series.updates.push(bar);
      },
      applyOptions: (next: Record<string, unknown>) => {
        series.options.push(next);
      },
      createPriceLine: (options: Record<string, unknown>) => {
        series.priceLines.push(options);
        return options;
      },
      removePriceLine: (line: Record<string, unknown>) => {
        series.priceLines = series.priceLines.filter((item) => item !== line);
      },
      coordinateToPrice: (y: number) => y,
    },
  };
}

/** Même interface que le greffon de lightweight-charts : les repères restent lisibles par le test. */
export function createSeriesMarkers(
  series: { record: FakeSeries },
  markers: Record<string, unknown>[],
) {
  series.record.markers = markers;
  return {
    setMarkers: (next: Record<string, unknown>[]) => {
      series.record.markers = next;
    },
  };
}

export function createChart(_container: HTMLElement, options: Record<string, unknown>) {
  const clickListeners = new Set<ClickListener>();
  const chart: FakeChart = {
    options: [options],
    series: [],
    paneStretchFactors: [],
    visibleRange: null,
    isRemoved: false,
    fitCount: 0,
    click: (y) => {
      clickListeners.forEach((listener) => {
        listener({ point: { x: 0, y }, paneIndex: 0 });
      });
    },
  };
  fakeCharts.push(chart);
  const listeners = new Set<RangeListener>();
  const timeScale = {
    setVisibleLogicalRange: (range: LogicalRange) => {
      chart.visibleRange = range;
      listeners.forEach((listener) => {
        listener(range);
      });
    },
    getVisibleLogicalRange: () => chart.visibleRange,
    fitContent: () => {
      chart.fitCount += 1;
    },
    subscribeVisibleLogicalRangeChange: (listener: RangeListener) => listeners.add(listener),
    unsubscribeVisibleLogicalRangeChange: (listener: RangeListener) => listeners.delete(listener),
  };
  return {
    addSeries: (definition: { type: string }, seriesOptions: unknown, pane = 0) => {
      const { record, api } = fakeSeries(definition, seriesOptions, pane);
      chart.series.push(record);
      return api;
    },
    panes: () =>
      chart.series.map((_, index) => ({
        setStretchFactor: (factor: number) => {
          chart.paneStretchFactors[index] = factor;
        },
      })),
    timeScale: () => timeScale,
    subscribeClick: (listener: ClickListener) => clickListeners.add(listener),
    unsubscribeClick: (listener: ClickListener) => clickListeners.delete(listener),
    applyOptions: (next: Record<string, unknown>) => {
      chart.options.push(next);
    },
    remove: () => {
      chart.isRemoved = true;
    },
  };
}
