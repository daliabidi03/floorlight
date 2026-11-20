import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { IndicatorCode, IndicatorResponse } from "@/shared/lib/api/generated/risk-lab";
import type { DataKind } from "@/shared/ui/DataBadge";

const RATE_DIGITS = 1;

/** Le ratio d'un indicateur, écrit à la française ; rien s'il manque. */
export function indicatorText(indicators: IndicatorResponse[], code: IndicatorCode): string {
  const indicator = indicators.find((item) => item.code === code);
  return indicator === undefined ? "" : formatRate(indicator.value, RATE_DIGITS);
}

/** « 12 378 MDT ». */
export function millionsOfDinars(amount: number): string {
  return `${formatNumber(amount, 0)} MDT`;
}

/** Un montant en millions, dans la devise de la banque : « 12 378 MDT », « 2 104 M EUR ». */
export function millionsIn(amount: number, currency: string | undefined): string {
  return currency === "EUR" ? `${formatNumber(amount, 0)} M EUR` : millionsOfDinars(amount);
}

/** Ce qu'est une banque du simulateur, en quelques mots (EXT-174). */
export function bankStatus(bank: {
  origin: string;
  isListed?: boolean;
  currency?: string;
  authority?: string;
}): string {
  if (bank.isListed === true) {
    return "Cotée à la Bourse de Tunis";
  }
  if (bank.authority === "CMF") {
    // Banque Zitouna (EXT-185) : hors cote, mais ses états financiers sont publiés au CMF
    return "Hors cote, états financiers publiés au CMF";
  }
  if (bank.currency === "EUR") {
    return "Stress test européen 2025";
  }
  return bank.origin === "SYNTHETIC" ? "Banque fictive" : "Groupe publié par la BCT";
}

/** Le badge d'une banque : publié, calculé d'après ce qui est publié, ou fictif (règle d'or 6). */
export function originKind(origin: string): DataKind {
  if (origin === "REPORTED") {
    return "reported";
  }
  return origin === "COMPUTED" ? "computed" : "synthetic";
}

/** « Banque conventionnelle C (Banque fictive — démonstration) » ; une vraie banque reste telle quelle. */
export function labelledBankName(bank: { bankName: string; profileNote?: string | null }): string {
  return bank.profileNote == null ? bank.bankName : `${bank.bankName} (${bank.profileNote})`;
}

/**
 * Un stress test lu pour l'écran : chaque banque fictive porte son étiquette dans tous les blocs
 * (verdict, trajectoires, pairs, tornade, export), pas seulement dans l'un d'eux (EXT-181).
 */
export function labelledRun<
  Run extends { banks: { bankName: string; profileNote?: string | null }[] },
>(run: Run): Run {
  return {
    ...run,
    banks: run.banks.map((bank) => ({ ...bank, bankName: labelledBankName(bank) })),
  };
}
