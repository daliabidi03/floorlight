import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type {
  ReplaceRiskLimitsRequest,
  RiskLimitRequest,
  RiskLimitRequestKind,
  RiskLimitResponse,
} from "@/shared/lib/api/generated/core-api";

/**
 * Une limite et ses deux seuils (ADR-012 D21), tels que le serveur les rend : un seuil
 * d'avertissement, un seuil de blocage, ou les deux.
 */
export interface LimitGroup {
  kind: RiskLimitRequestKind;
  /** null : la règle générale du type. */
  target: string | null;
  warning: RiskLimitResponse | null;
  blocking: RiskLimitResponse | null;
  isPlatformDefault: boolean;
}

/**
 * Une ligne du formulaire : une limite et ses deux seuils saisis en pourcentage (« 40 », « 2,5 ») ;
 * un seuil vide n'est pas utilisé.
 */
export interface LimitRow {
  kind: RiskLimitRequestKind;
  /** Vide : la règle générale du type. */
  target: string;
  warningPercent: string;
  blockingPercent: string;
}

/** Problèmes de saisie d'une ligne, par champ. */
export interface LimitRowProblems {
  warning?: string;
  blocking?: string;
}

/** Les types, dans l'ordre où l'écran les présente. */
export const LIMIT_KINDS: RiskLimitRequestKind[] = [
  "MAX_POSITION_WEIGHT",
  "MAX_ASSET_CLASS_WEIGHT",
  "MAX_CURRENCY_WEIGHT",
  "MAX_DAILY_VAR",
];

const MIN_PERCENT = 0.01;
const MAX_PERCENT = 100;
const PERCENT_DECIMALS = 2;
/** Part envoyée au serveur : 4 décimales au plus (0,0001 = 0,01 %). */
const SHARE_DECIMALS = 4;
const SHARE_PROBLEM = "Une part de 0,01 à 100 %.";

/** « 0.4000 » → « 40 » ; « 0.025 » → « 2,5 ». */
function percentOf(threshold: string): string {
  return String(Number((Number(threshold) * 100).toFixed(PERCENT_DECIMALS))).replace(".", ",");
}

/** Les seuils regroupés par limite (type et cible), dans l'ordre du serveur. */
export function groupLimits(rules: RiskLimitResponse[]): LimitGroup[] {
  const groups: LimitGroup[] = [];
  for (const rule of rules) {
    let group = groups.find((each) => each.kind === rule.kind && each.target === rule.target);
    if (group === undefined) {
      group = {
        kind: rule.kind,
        target: rule.target,
        warning: null,
        blocking: null,
        isPlatformDefault: rule.isPlatformDefault,
      };
      groups.push(group);
    }
    if (rule.severity === "BLOCK") {
      group.blocking = rule;
    } else {
      group.warning = rule;
    }
  }
  return groups;
}

/** Règles générales (une ligne par type, dans l'ordre) et exceptions, depuis les limites qui s'appliquent. */
export function rowsOf(rules: RiskLimitResponse[]): {
  general: LimitRow[];
  exceptions: LimitRow[];
} {
  const groups = groupLimits(rules);
  const toRow = (group: LimitGroup): LimitRow => ({
    kind: group.kind,
    target: group.target ?? "",
    warningPercent: group.warning === null ? "" : percentOf(group.warning.threshold),
    blockingPercent: group.blocking === null ? "" : percentOf(group.blocking.threshold),
  });
  return {
    general: LIMIT_KINDS.flatMap((kind) =>
      groups.filter((group) => group.kind === kind && group.target === null).map(toRow),
    ),
    exceptions: groups.filter((group) => group.target !== null).map(toRow),
  };
}

/** Le pourcentage saisi, ou null s'il est vide. */
function percentValue(text: string): number | null {
  return text.trim() === "" ? null : Number(normalizeDecimalInput(text));
}

function isValidPercent(percent: number | null): boolean {
  return (
    percent === null || (!Number.isNaN(percent) && percent >= MIN_PERCENT && percent <= MAX_PERCENT)
  );
}

/** Problèmes de saisie, par rang de ligne (règles générales, puis exceptions). */
export function limitProblems(rows: LimitRow[]): Record<number, LimitRowProblems> {
  const problems: Record<number, LimitRowProblems> = {};
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    const warning = percentValue(row.warningPercent);
    const blocking = percentValue(row.blockingPercent);
    const found: LimitRowProblems = {};
    if (!isValidPercent(warning)) {
      found.warning = SHARE_PROBLEM;
    }
    if (!isValidPercent(blocking)) {
      found.blocking = SHARE_PROBLEM;
    }
    if (warning === null && blocking === null) {
      found.warning = "Donnez au moins un seuil : avertissement ou blocage.";
    }
    if (
      found.warning === undefined &&
      found.blocking === undefined &&
      warning !== null &&
      blocking !== null &&
      warning >= blocking
    ) {
      found.blocking = "Le blocage doit être plus haut que l'avertissement.";
    }
    const key = `${row.kind}|${row.target.trim().toUpperCase()}`;
    if (seen.has(key)) {
      found.warning = "Cette limite est déjà donnée plus haut.";
    }
    seen.add(key);
    if (found.warning !== undefined || found.blocking !== undefined) {
      problems[index] = found;
    }
  });
  return problems;
}

function share(percent: string): string {
  return String(Number((Number(normalizeDecimalInput(percent)) / 100).toFixed(SHARE_DECIMALS)));
}

/**
 * Ce que l'on envoie : un seuil d'avertissement puis un seuil de blocage par ligne (s'ils sont
 * saisis), en parts décimales, cible en majuscules ou rien pour une règle générale.
 */
export function limitsRequest(rows: LimitRow[]): ReplaceRiskLimitsRequest {
  return {
    rules: rows.flatMap((row) => {
      const trimmed = row.target.trim().toUpperCase();
      const target = trimmed === "" ? null : trimmed;
      const rules: RiskLimitRequest[] = [];
      if (row.warningPercent.trim() !== "") {
        rules.push({
          kind: row.kind,
          target,
          threshold: share(row.warningPercent),
          severity: "WARN",
        });
      }
      if (row.blockingPercent.trim() !== "") {
        rules.push({
          kind: row.kind,
          target,
          threshold: share(row.blockingPercent),
          severity: "BLOCK",
        });
      }
      return rules;
    }),
  };
}
