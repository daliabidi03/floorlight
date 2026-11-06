import { formatPoints, formatRate } from "@/shared/i18n/format";
import type {
  BankResultResponse,
  HeatRowResponse,
  IndicatorPathResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";

const BASE_YEAR = 2024;
const RATE_DIGITS = 1;
const MAX_SERIES = 6;
const SOLVENCY = "SOLVENCY_RATIO";

export const BANK_TYPES = [
  { value: "CONVENTIONAL", label: "Conventionnelles" },
  { value: "ISLAMIC", label: "Islamiques" },
] as const;

/** Les indicateurs d'un stress test : mêmes codes pour toutes les banques, libellés de la première. */
export function indicatorChoices(run: StressRunResponse): { code: string; label: string }[] {
  return (run.banks[0]?.indicators ?? []).map(({ code, label }) => ({ code, label }));
}

/** 2024, puis une date par année du scénario : l'axe du graphique des trajectoires. */
export function trajectoryDates(horizon: number): string[] {
  return Array.from({ length: horizon + 1 }, (_, year) => `${String(BASE_YEAR + year)}-12-31`);
}

/** « 2024 » pour le départ, « Année 2 » ensuite : les années d'un scénario sont fictives. */
export function trajectoryYear(day: string): string {
  const year = Number(day.slice(0, 4)) - BASE_YEAR;
  return year === 0 ? String(BASE_YEAR) : `Année ${String(year)}`;
}

function lineOf(bank: BankResultResponse, code: string): IndicatorPathResponse | undefined {
  return bank.indicators.find((line) => line.code === code);
}

export interface TrajectoryLine {
  key: string;
  label: string;
  values: number[];
}

/** Une ligne par banque pour un indicateur : le départ, puis chaque année. */
export function trajectoryLines(run: StressRunResponse, code: string): TrajectoryLine[] {
  return run.banks.map((bank) => {
    const line = lineOf(bank, code);
    return {
      key: bank.bankCode,
      label: bank.bankName,
      values: line === undefined ? [] : [line.start, ...line.values],
    };
  });
}

function moveOf(line: TrajectoryLine): number {
  return Math.abs((line.values.at(-1) ?? 0) - (line.values[0] ?? 0));
}

/** Six courbes au plus (docs/02 §3) : celles des banques qui bougent le plus. */
export function chartedLines(lines: TrajectoryLine[]): TrajectoryLine[] {
  return lines.length <= MAX_SERIES
    ? lines
    : [...lines].sort((first, second) => moveOf(second) - moveOf(first)).slice(0, MAX_SERIES);
}

/** Banque la plus touchée sur un indicateur : le plus grand écart entre le départ et la fin. */
export function trajectoryTakeaway(run: StressRunResponse, code: string): string {
  const moves = run.banks.flatMap((bank) => {
    const line = lineOf(bank, code);
    const last = line?.values.at(-1);
    return line === undefined || last === undefined ? [] : [{ bank, line, last }];
  });
  const widest = moves.reduce<(typeof moves)[number] | null>(
    (best, move) =>
      best === null || Math.abs(move.last - move.line.start) > Math.abs(best.last - best.line.start)
        ? move
        : best,
    null,
  );
  if (widest === null) {
    return "Ce stress test ne contient aucune banque.";
  }
  const { bank, line, last } = widest;
  return `Le plus grand écart : ${bank.bankName}, de ${formatRate(line.start, RATE_DIGITS)} à ${formatRate(last, RATE_DIGITS)} en fin de scénario.`;
}

function mean(values: number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export interface TypeSummary {
  value: string;
  label: string;
  bankCount: number;
  /** Baisse moyenne de la solvabilité, en points de pourcentage, de 2024 à la fin du scénario. */
  solvencyChange: number;
  /** Le plus bas atteint, en moyenne sur les banques de ce type. */
  lowestSolvency: number;
  resilienceScore: number;
  absorbedByDepositors: number;
}

function summaryOf(
  type: (typeof BANK_TYPES)[number],
  banks: BankResultResponse[],
): TypeSummary | null {
  const lines = banks.flatMap((bank) => lineOf(bank, SOLVENCY) ?? []);
  if (lines.length === 0) {
    return null;
  }
  return {
    ...type,
    bankCount: banks.length,
    solvencyChange: mean(lines.map((line) => (line.values.at(-1) ?? line.start) - line.start)),
    lowestSolvency: mean(lines.map((line) => Math.min(line.start, ...line.values))),
    resilienceScore: mean(banks.map((bank) => bank.resilienceScore)),
    absorbedByDepositors: mean(banks.map((bank) => bank.absorbedByDepositors)),
  };
}

/** ST-RES-06 : les deux types de banques, côte à côte ; vide si le test n'en compte qu'un. */
export function typeSummaries(run: StressRunResponse): TypeSummary[] {
  const summaries = BANK_TYPES.flatMap(
    (type) =>
      summaryOf(
        type,
        run.banks.filter((bank) => bank.bankType === type.value),
      ) ?? [],
  );
  return summaries.length === BANK_TYPES.length ? summaries : [];
}

/** Quel type perd le plus de solvabilité, et de combien de points. */
export function typeTakeaway([first, second]: TypeSummary[]): string {
  if (first === undefined || second === undefined) {
    return "";
  }
  const [worse, better] =
    first.solvencyChange <= second.solvencyChange ? [first, second] : [second, first];
  const gap = better.solvencyChange - worse.solvencyChange;
  if (gap === 0) {
    return "Les deux types de banques perdent autant de solvabilité.";
  }
  const points = formatPoints(gap, RATE_DIGITS).replace("+", "");
  return `Les banques ${worse.label.toLowerCase()} perdent ${points} de solvabilité de plus que les ${better.label.toLowerCase()}.`;
}

/** La cellule d'un scénario la plus grave : combien d'indicateurs sont en zone rouge. */
function redCount(row: HeatRowResponse): number {
  return row.cells.filter((cell) => cell.zone === "RED").length;
}

/** ST-RES-07 : le scénario qui pousse le plus d'indicateurs en zone rouge. */
export function heatmapTakeaway(rows: HeatRowResponse[]): string {
  const worst = rows.reduce<HeatRowResponse | null>(
    (best, row) => (best === null || redCount(row) > redCount(best) ? row : best),
    null,
  );
  if (worst === null) {
    return "Aucun scénario à comparer.";
  }
  const count = redCount(worst);
  if (count === 0) {
    return "Aucun scénario ne fait passer un indicateur en zone rouge pour cette banque.";
  }
  const indicators = count === 1 ? "un indicateur" : `${String(count)} indicateurs`;
  return `Scénario le plus dur : ${worst.name}, avec ${indicators} en zone rouge.`;
}
