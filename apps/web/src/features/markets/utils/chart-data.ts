import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import type { CandleResponse, Timeframe } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatDateTime, formatNumber, formatPercent } from "@/shared/i18n/format";
import type { DataKind } from "@/shared/ui/DataBadge";

import { decimalsOf } from "./price-format";
import { INTRADAY_SECONDS, isIntraday } from "./timeframes";

/**
 * Bougie prête pour le graphique. Les prix exacts arrivent en texte ; la conversion en nombre ne
 * sert qu'au dessin, jamais à un calcul d'argent (CLAUDE.md §9).
 */
export interface ChartBar {
  /** Début de la bougie, en secondes UTC */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** Code de la source (table des sources du moteur de marché) */
  source: string;
}

export function toChartBars(candles: CandleResponse[]): ChartBar[] {
  return candles.map((candle) => ({
    time: Date.parse(candle.time) / 1_000,
    open: Number(candle.open),
    high: Number(candle.high),
    low: Number(candle.low),
    close: Number(candle.close),
    volume: candle.volume,
    source: candle.source,
  }));
}

/**
 * Bougie en cours mise à jour par une cotation, pour les unités intrajournalières : même
 * découpage que le moteur de marché (périodes alignées sur l'heure UTC, F-MKT-11). Une cotation
 * d'une nouvelle période ouvre une nouvelle bougie ; une cotation plus ancienne est ignorée.
 */
export function withQuote(
  bars: ChartBar[],
  quote: QuoteResponse,
  timeframe: Timeframe,
  volumeAdded: number,
): ChartBar[] {
  const length = INTRADAY_SECONDS[timeframe];
  const last = bars.at(-1);
  // Un graphique ne mêle jamais deux sources (ex. le repli simulé du mode Réel différé)
  if (length === undefined || last?.source !== quote.source) {
    return bars;
  }
  // Instant du prix sur sa place (rejoué, ou différé chez le fournisseur), comme ses bougies
  const start = Math.floor(Date.parse(quote.quotedAt) / 1_000 / length) * length;
  const price = Number(quote.price);
  if (start < last.time) {
    return bars;
  }
  if (start === last.time) {
    const updated: ChartBar = {
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
      volume: last.volume + volumeAdded,
      source: quote.source,
    };
    return [...bars.slice(0, -1), updated];
  }
  const opened: ChartBar = {
    time: start,
    open: price,
    high: price,
    low: price,
    close: price,
    volume: volumeAdded,
    source: quote.source,
  };
  return [...bars, opened];
}

/**
 * La seule bougie qui change entre deux états, quand c'est la dernière (mise à jour en direct) ;
 * null s'il faut tout redessiner.
 */
export function liveChange(previous: ChartBar[], next: ChartBar[]): ChartBar | null {
  const isSameHistory =
    previous.length > 0 &&
    previous[0] === next[0] &&
    (next.length === previous.length || next.length === previous.length + 1) &&
    previous[previous.length - 2] === next[previous.length - 2];
  return isSameHistory ? (next.at(-1) ?? null) : null;
}

/**
 * Bougies affichées : celles de la plage visible du graphique, ou les `count` dernières tant que
 * le graphique ne l'a pas encore indiquée. Une plage d'un autre jeu de bougies est ramenée dedans.
 */
export function visibleBarsOf(
  bars: ChartBar[],
  range: { first: number; last: number } | null,
  count: number,
): ChartBar[] {
  if (range === null || range.first >= bars.length) {
    return bars.slice(-count);
  }
  return bars.slice(range.first, range.last + 1);
}

/** Date d'une bougie : jour seul à partir de D1, sinon date et heure dans le fuseau choisi. */
export function formatBarTime(time: number, timeframe: Timeframe, timezone: string): string {
  const moment = new Date(time * 1_000);
  return isIntraday(timeframe)
    ? formatDateTime(moment, timezone)
    : formatDate(moment.toISOString().slice(0, 10));
}

/**
 * Ligne « À retenir » (docs/02 §4) : variation entre l'ouverture de la première bougie et la
 * clôture de la dernière, avec le plus haut et le plus bas de la période.
 */
/** Les chiffres d'une période de bougies (F-ANA-12) : ouverture, clôture, extrêmes, variation. */
export interface PeriodFigures {
  firstOpen: number;
  lastClose: number;
  highest: number;
  lowest: number;
  /** Variation simple de la période : clôture de la dernière bougie / ouverture de la première − 1. */
  simpleReturn: number;
}

/** Les chiffres des bougies affichées ; null sans bougie. */
export function periodFiguresOf(bars: readonly ChartBar[]): PeriodFigures | null {
  const first = bars[0];
  const last = bars.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  return {
    firstOpen: first.open,
    lastClose: last.close,
    highest: Math.max(...bars.map((bar) => bar.high)),
    lowest: Math.min(...bars.map((bar) => bar.low)),
    simpleReturn: first.open === 0 ? 0 : last.close / first.open - 1,
  };
}

export function chartTakeaway(
  bars: ChartBar[],
  timeframe: Timeframe,
  timezone: string,
  tickSize: string,
  currency: string,
): string {
  const first = bars[0];
  const last = bars.at(-1);
  const figures = periodFiguresOf(bars);
  if (first === undefined || last === undefined || figures === null) {
    return "";
  }
  const decimals = decimalsOf(tickSize);
  const price = (value: number) => formatNumber(value, decimals);
  const change = figures.simpleReturn;
  // Deux décimales : une devise bouge souvent de moins de 0,1 % sur la période affichée.
  const movement =
    change > 0
      ? `a progressé de ${formatPercent(change, 2)}`
      : change < 0
        ? `a reculé de ${formatPercent(change, 2)}`
        : "n'a pas varié";
  const { highest, lowest } = figures;
  // Le mouvement d'abord, en une proposition courte ; la période et les extrêmes ensuite (EXT-87)
  return (
    `le cours ${movement}, de ${price(first.open)} à ${price(last.close)} ${currency} ; ` +
    `du ${formatBarTime(first.time, timeframe, timezone)} au ` +
    `${formatBarTime(last.time, timeframe, timezone)}, ` +
    `plus haut ${price(highest)}, plus bas ${price(lowest)}.`
  );
}

/** Badge de chaque source citée (règle d'or 6) ; une source inconnue n'est que citée en texte. */
const KIND_OF_SOURCE: Record<string, DataKind> = {
  SIMULATED: "simulated",
  SYNTHETIC: "synthetic",
  HISTORICAL_REPLAY: "replay",
  REAL_DELAYED: "real-delayed",
  YAHOO_FINANCE: "historical",
  US_TREASURY: "historical",
  ECB_YIELD_CURVE: "historical",
  COMPUTED_FROM_CURVE: "computed",
};

export function dataKindsOf(sourceCodes: string[]): DataKind[] {
  const kinds = sourceCodes.flatMap((code) => {
    const kind = KIND_OF_SOURCE[code];
    return kind === undefined ? [] : [kind];
  });
  return [...new Set(kinds)];
}
