import type { IndicatorsResponse } from "@/shared/lib/api/generated/market-engine";
import type { GlossaryCode } from "@/shared/lib/glossary";

/** Les indicateurs lus sur l'onglet Technique, calculés par le serveur (ANA-01). */
export const TECHNICAL_SPECS = [
  "RSI:14",
  "SMA:20",
  "SMA:50",
  "MACD:12:26:9",
  "BOLLINGER:20:2",
  "ATR:14",
];
const OVERBOUGHT_RSI = 70;
const OVERSOLD_RSI = 30;

export interface TechnicalReading {
  spec: string;
  label: string;
  code: GlossaryCode;
  values: { label: string; value: number }[];
  /** Ce que dit le chiffre, en une phrase ; rien quand il ne dit rien à lui seul. */
  reading: string | null;
}

function lastValueOf(response: IndicatorsResponse, spec: string, line: string): number | null {
  const indicator = response.indicators.find((item) => item.spec === spec);
  const points = indicator?.lines.find((item) => item.key === line)?.points ?? [];
  return points.at(-1)?.value ?? null;
}

function rsiReading(value: number): string {
  if (value >= OVERBOUGHT_RSI) {
    return "Au-dessus de 70 : zone dite de surachat, la hausse récente est forte.";
  }
  if (value <= OVERSOLD_RSI) {
    return "Sous 30 : zone dite de survente, la baisse récente est forte.";
  }
  return "Entre 30 et 70 : zone neutre.";
}

function averagesReading(short: number, long: number): string {
  return short >= long
    ? "La moyenne sur 20 séances est au-dessus de celle sur 50 : le rythme récent est plus haut."
    : "La moyenne sur 20 séances est sous celle sur 50 : le rythme récent est plus bas.";
}

function macdReading(macd: number, signal: number): string {
  return macd >= signal
    ? "Le MACD est au-dessus de sa ligne de signal : l'élan est haussier."
    : "Le MACD est sous sa ligne de signal : l'élan est baissier.";
}

/** Les dernières valeurs des indicateurs, et leur lecture selon des règles écrites et testées. */
export function technicalReadings(response: IndicatorsResponse): TechnicalReading[] {
  const readings: TechnicalReading[] = [];
  const rsi = lastValueOf(response, "RSI:14", "rsi");
  const short = lastValueOf(response, "SMA:20", "sma");
  const long = lastValueOf(response, "SMA:50", "sma");
  const macd = lastValueOf(response, "MACD:12:26:9", "macd");
  const signal = lastValueOf(response, "MACD:12:26:9", "signal");
  const upper = lastValueOf(response, "BOLLINGER:20:2", "upper");
  const lower = lastValueOf(response, "BOLLINGER:20:2", "lower");
  const atr = lastValueOf(response, "ATR:14", "atr");
  if (rsi !== null) {
    readings.push({
      spec: "RSI:14",
      label: "RSI 14",
      code: "rsi",
      values: [{ label: "RSI", value: rsi }],
      reading: rsiReading(rsi),
    });
  }
  if (short !== null && long !== null) {
    readings.push({
      spec: "SMA",
      label: "Moyennes mobiles",
      code: "sma",
      values: [
        { label: "20 séances", value: short },
        { label: "50 séances", value: long },
      ],
      reading: averagesReading(short, long),
    });
  }
  if (macd !== null && signal !== null) {
    readings.push({
      spec: "MACD",
      label: "MACD 12, 26, 9",
      code: "macd",
      values: [
        { label: "MACD", value: macd },
        { label: "Signal", value: signal },
      ],
      reading: macdReading(macd, signal),
    });
  }
  if (upper !== null && lower !== null) {
    readings.push({
      spec: "BOLLINGER",
      label: "Bandes de Bollinger",
      code: "bollinger-bands",
      values: [
        { label: "Haute", value: upper },
        { label: "Basse", value: lower },
      ],
      reading: null,
    });
  }
  if (atr !== null) {
    readings.push({
      spec: "ATR",
      label: "ATR 14",
      code: "atr",
      values: [{ label: "ATR", value: atr }],
      reading: "L'amplitude moyenne d'une séance sur 14 séances, dans la devise de l'instrument.",
    });
  }
  return readings;
}
