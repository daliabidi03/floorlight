/**
 * Faux graphique des tests : jsdom ne dessine pas sur un canvas. Même interface que la partie de
 * lightweight-charts utilisée par PriceChart ; chaque appel est enregistré pour être vérifié.
 */

type LogicalRange = { from: number; to: number } | null;
type RangeListener = (range: LogicalRange) => void;

export interface FakeSeries {
  type: string;
  pane: number;
  options: Record<string, unknown>[];
  data: unknown[];
  updates: unknown[];
}

export interface FakeChart {
  options: Record<string, unknown>[];
  series: FakeSeries[];
  paneHeights: number[];
  visibleRange: LogicalRange;
  isRemoved: boolean;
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
  };
  return {
    record: series,
    api: {
      setData: (data: unknown[]) => {
        series.data = data;
      },
      update: (bar: unknown) => {
        series.updates.push(bar);
      },
      applyOptions: (next: Record<string, unknown>) => {
        series.options.push(next);
      },
    },
  };
}

export function createChart(_container: HTMLElement, options: Record<string, unknown>) {
  const chart: FakeChart = {
    options: [options],
    series: [],
    paneHeights: [],
    visibleRange: null,
    isRemoved: false,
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
        setHeight: (height: number) => {
          chart.paneHeights[index] = height;
        },
      })),
    timeScale: () => timeScale,
    applyOptions: (next: Record<string, unknown>) => {
      chart.options.push(next);
    },
    remove: () => {
      chart.isRemoved = true;
    },
  };
}
