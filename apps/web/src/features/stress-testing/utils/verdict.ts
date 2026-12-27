import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  BankResultResponse,
  IndicatorCode,
  IndicatorGuideResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";

const RATE_DIGITS = 1;
/** Les deux chiffres du verdict (EXT-91) : peut-elle absorber ses pertes, peut-elle payer. */
const KEY_INDICATORS: IndicatorCode[] = ["SOLVENCY_RATIO", "LIQUIDITY_RATIO"];

/** Chaque indicateur en mots simples, pour les phrases du verdict et de la démo. */
const PLAIN_NAMES: Record<string, string> = {
  SOLVENCY_RATIO: "la solvabilité",
  LIQUIDITY_RATIO: "la liquidité",
  ROA: "la rentabilité des actifs (ROA)",
  ROE: "la rentabilité des fonds propres (ROE)",
  NPL_RATIO: "la part de créances douteuses",
  COST_OF_RISK: "le coût du risque",
  NET_MARGIN: "la marge nette",
};

/** Le verdict d'une banque face à un scénario : elle tient, ou elle franchit un seuil clé. */
export type Verdict = "RESISTS" | "FRAGILE";

const VERDICT_LABELS: Record<Verdict, string> = {
  RESISTS: "Résiste",
  FRAGILE: "Fragile",
};

/** Un chiffre clé du verdict : avant le choc, au pire du scénario, et le seuil à ne pas franchir. */
export interface KeyFigure {
  code: string;
  label: string;
  before: number;
  /** La plus mauvaise valeur du scénario : la plus basse si la baisse est mauvaise. */
  worst: number;
  threshold: number | null;
  /** Vrai si le seuil est une règle de la BCT ; faux pour un repère de lecture. */
  isRegulatory: boolean;
  /** Ce que mesure l'indicateur, et d'où vient son seuil (guide de risk-lab, EXT-71). */
  explanation: string | null;
  isBreached: boolean;
  /** Le rang de la première année en zone rouge (0 : la première), ou rien. */
  firstRedStep: number | null;
}

type IndicatorPath = BankResultResponse["indicators"][number];

export function plainName(path: Pick<IndicatorPath, "code" | "label">): string {
  return PLAIN_NAMES[path.code] ?? path.label;
}

/** « la solvabilité » → « La solvabilité ». */
function upperFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « Ratio… » → « ratio… » ; « ROA » reste en majuscules. */
function lowerFirst(text: string): string {
  return /^\p{Lu}{2}/u.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
}

/** Un indicateur de la banque, avant et au pire du scénario, avec son seuil rouge en vigueur. */
function figureOf(path: IndicatorPath, guide: IndicatorGuideResponse[]): KeyFigure {
  const rule = guide.find((item) => item.code === path.code);
  const isLowBad = rule?.isLowBad ?? true;
  const all = [path.start, ...path.values];
  const worst = isLowBad ? Math.min(...all) : Math.max(...all);
  const threshold = rule?.red ?? null;
  return {
    code: path.code,
    label: path.label,
    before: path.start,
    worst,
    threshold,
    isRegulatory: rule?.basis === "REGULATORY",
    explanation: rule === undefined ? null : `${rule.definition} ${rule.basisText}`,
    firstRedStep: path.zones.includes("RED") ? path.zones.indexOf("RED") : null,
    isBreached:
      path.zones.includes("RED") ||
      (threshold !== null && (isLowBad ? worst < threshold : worst > threshold)),
  };
}

/** La solvabilité et la liquidité d'une banque, avant et au pire du scénario, avec leur seuil. */
export function keyFigures(bank: BankResultResponse, guide: IndicatorGuideResponse[]): KeyFigure[] {
  return KEY_INDICATORS.flatMap((code) => {
    const path = bank.indicators.find((item) => item.code === code);
    return path === undefined ? [] : [figureOf(path, guide)];
  });
}

/**
 * « Fragile » si la solvabilité ou la liquidité franchit son seuil (règle de la BCT pour la
 * solvabilité), c'est-à-dire exactement les chiffres affichés sous le verdict ; « Résiste » sinon
 * (EXT-91). Un autre indicateur en zone rouge ne change pas le verdict : il est « à surveiller ».
 */
export function verdictOf(bank: BankResultResponse, figures: KeyFigure[]): Verdict {
  return bank.breachYear !== null || figures.some((figure) => figure.isBreached)
    ? "FRAGILE"
    : "RESISTS";
}

/** Sous ce score (F-ST-11), la banque tient mais a perdu plus des trois quarts de sa marge. */
const NARROW_SCORE = 25;

/** Vrai si la banque résiste avec presque plus de marge : le verdict ne change pas, il se nuance. */
export function isNarrowPass(bank: BankResultResponse, verdict: Verdict): boolean {
  return verdict === "RESISTS" && bank.resilienceScore < NARROW_SCORE;
}

/** Le verdict écrit : « Résiste », « Résiste de justesse » ou « Fragile ». */
export function verdictLabel(bank: BankResultResponse, verdict: Verdict): string {
  return isNarrowPass(bank, verdict) ? "Résiste de justesse" : VERDICT_LABELS[verdict];
}

/** La couleur du verdict : vert, orange de justesse, rouge. */
export function verdictTone(bank: BankResultResponse, verdict: Verdict): string {
  if (isNarrowPass(bank, verdict)) {
    return "text-warning-text";
  }
  return verdict === "RESISTS" ? "text-gain-text" : "text-loss-text";
}

/** « 13,4 % » : un ratio du verdict, au dixième de point. */
export function ratioText(value: number): string {
  return formatRate(value, RATE_DIGITS);
}

/**
 * La phrase qui relie le verdict au score de résilience (EXT-242, R-19) : « Résiste » à côté de
 * « 15 / 100 » se lisait comme une contradiction. Le score dit la part de la marge de départ
 * au-dessus du minimum que la banque garde au plus bas (F-ST-11) ; il ne décide pas du verdict.
 */
export function resilienceSentence(score: number): string {
  const kept = Math.round(score);
  return kept <= 0
    ? "Au plus bas, la banque n'a plus de marge au-dessus du minimum."
    : `Au plus bas, la banque garde ${formatNumber(kept, 0)} % de sa marge au-dessus du minimum.`;
}

/**
 * La phrase sous le verdict : le seuil franchi et l'année, ou que les deux chiffres clés tiennent.
 * `years` : la vraie année de chaque pas du scénario (EXT-70).
 */
export function verdictReason(
  bank: BankResultResponse,
  figures: KeyFigure[],
  years: readonly number[],
): string {
  const breached = figures.find((figure) => figure.isBreached);
  if (breached === undefined) {
    return "Solvabilité et liquidité restent au-dessus de leurs seuils.";
  }
  // La solvabilité a son année de rupture calculée par risk-lab ; la liquidité, sa zone rouge
  const year =
    breached.code === "SOLVENCY_RATIO" && bank.breachYear !== null
      ? bank.breachYear
      : breached.firstRedStep === null
        ? undefined
        : years[breached.firstRedStep];
  const limit = breached.threshold === null ? "son seuil" : ratioText(breached.threshold);
  const when = year === undefined ? "" : ` en ${String(year)}`;
  return `${upperFirst(plainName(breached))} passe sous ${limit}${when}.`;
}

/** Un autre indicateur entré en zone rouge, à surveiller sans changer le verdict ; ou rien. */
export function watchNote(
  bank: BankResultResponse,
  guide: IndicatorGuideResponse[],
  years: readonly number[],
): string | null {
  const red = bank.indicators.find(
    (item) => item.zones.includes("RED") && !(KEY_INDICATORS as string[]).includes(item.code),
  );
  if (red === undefined) {
    return null;
  }
  const figure = figureOf(red, guide);
  const year = figure.firstRedStep === null ? undefined : years[figure.firstRedStep];
  const when = year === undefined ? "" : ` en ${String(year)}`;
  return `À surveiller : ${plainName(red)} en zone rouge${when} (${ratioText(figure.worst)}).`;
}

/** Combien de banques d'un test sont fragiles, et combien résistent avec un point à surveiller. */
export interface VerdictCounts {
  count: number;
  fragile: number;
  watched: number;
}

/**
 * Les deux chiffres clés de l'espace de résultats (EXT-181) : « Fragiles » compte exactement les
 * verdicts « Fragile » ; « À surveiller » compte les banques qui résistent avec un autre indicateur
 * en zone rouge. Une banque n'est jamais comptée deux fois.
 */
export function verdictCounts(
  banks: readonly BankResultResponse[],
  guide: IndicatorGuideResponse[],
): VerdictCounts {
  const verdicts = banks.map((bank) => ({
    verdict: verdictOf(bank, keyFigures(bank, guide)),
    hasWatch: watchNote(bank, guide, []) !== null,
  }));
  return {
    count: banks.length,
    fragile: verdicts.filter((item) => item.verdict === "FRAGILE").length,
    watched: verdicts.filter((item) => item.verdict === "RESISTS" && item.hasWatch).length,
  };
}

/** « Banques conventionnelles tunisiennes (19) » → « Les 19 banques conventionnelles tunisiennes ». */
function bankSubject(name: string): string {
  const group = /^(.*) \((\d+)\)$/.exec(name);
  return group === null ? name : `Les ${group[2] ?? ""} ${lowerFirst(group[1] ?? name)}`;
}

/**
 * Les quatre étapes de la démo guidée (EXT-91), une phrase courte chacune : la banque, la crise,
 * ses effets sur les indicateurs, le verdict.
 */
export function demoSteps(run: StressRunResponse, guide: IndicatorGuideResponse[]): string[] {
  const [bank] = run.banks;
  if (bank === undefined) {
    return [];
  }
  const figures = keyFigures(bank, guide);
  const solvency = figures.find((figure) => figure.code === "SOLVENCY_RATIO");
  const span = `${String(run.years[0] ?? run.baseYear)} à ${String(run.years.at(-1) ?? run.baseYear)}`;
  const isGroup = /\(\d+\)$/.test(bank.bankName);
  const minimum = solvency?.threshold == null ? "" : ` (minimum ${ratioText(solvency.threshold)})`;
  return [
    solvency === undefined
      ? `${bankSubject(bank.bankName)}, bilans de ${String(run.baseYear)}.`
      : `${bankSubject(bank.bankName)}${isGroup ? ", vues comme une seule" : ""} : solvabilité de ${ratioText(solvency.before)}.`,
    `Crise : ${run.scenarioName.toLowerCase()}, de ${span}.`,
    solvency === undefined
      ? "Les pertes réduisent ses fonds propres."
      : `Sa solvabilité tombe à ${ratioText(solvency.worst)} au plus bas${minimum}.`,
    `${verdictLabel(bank, verdictOf(bank, figures))} : ${lowerFirst(verdictReason(bank, figures, run.years))}`,
  ];
}
