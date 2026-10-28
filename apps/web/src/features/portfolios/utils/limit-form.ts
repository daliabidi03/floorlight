import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type {
  ReplaceRiskLimitsRequest,
  RiskLimitRequestKind,
  RiskLimitRequestSeverity,
  RiskLimitResponse,
} from "@/shared/lib/api/generated/core-api";

/** Une ligne du formulaire : la part est saisie en pourcentage (« 40 », « 2,5 »). */
export interface LimitRow {
  kind: RiskLimitRequestKind;
  /** Vide : la règle générale du type. */
  target: string;
  percent: string;
  severity: RiskLimitRequestSeverity;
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

/** « 0.4000 » → « 40 » ; « 0.025 » → « 2,5 ». */
function percentOf(threshold: string): string {
  return String(Number((Number(threshold) * 100).toFixed(PERCENT_DECIMALS))).replace(".", ",");
}

/** Règles générales (une par type, dans l'ordre) et exceptions, depuis les limites qui s'appliquent. */
export function rowsOf(rules: RiskLimitResponse[]): {
  general: LimitRow[];
  exceptions: LimitRow[];
} {
  const toRow = (rule: RiskLimitResponse): LimitRow => ({
    kind: rule.kind,
    target: rule.target ?? "",
    percent: percentOf(rule.threshold),
    severity: rule.severity,
  });
  return {
    general: LIMIT_KINDS.flatMap((kind) =>
      rules.filter((rule) => rule.kind === kind && rule.target === null).map(toRow),
    ),
    exceptions: rules.filter((rule) => rule.target !== null).map(toRow),
  };
}

/** Problèmes de saisie, par rang de ligne (règles générales, puis exceptions). */
export function limitProblems(rows: LimitRow[]): Record<number, string> {
  const problems: Record<number, string> = {};
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    const percent = Number(normalizeDecimalInput(row.percent));
    if (
      row.percent.trim() === "" ||
      Number.isNaN(percent) ||
      percent < MIN_PERCENT ||
      percent > MAX_PERCENT
    ) {
      problems[index] = "Une part de 0,01 à 100 %.";
      return;
    }
    const key = `${row.kind}|${row.target.trim().toUpperCase()}`;
    if (seen.has(key)) {
      problems[index] = "Cette limite est déjà donnée plus haut.";
      return;
    }
    seen.add(key);
  });
  return problems;
}

/** Ce que l'on envoie : parts décimales, cible en majuscules ou rien pour une règle générale. */
export function limitsRequest(rows: LimitRow[]): ReplaceRiskLimitsRequest {
  return {
    rules: rows.map((row) => {
      const target = row.target.trim().toUpperCase();
      return {
        kind: row.kind,
        target: target === "" ? null : target,
        threshold: String(
          Number((Number(normalizeDecimalInput(row.percent)) / 100).toFixed(SHARE_DECIMALS)),
        ),
        severity: row.severity,
      };
    }),
  };
}
