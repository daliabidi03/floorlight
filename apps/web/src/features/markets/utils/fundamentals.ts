import type {
  CurrencyFundamentalsResponse,
  DividendBasis,
  FactorSide,
  EquityFundamentalsResponse,
  FundamentalMetric,
  OfficialReportResponse,
  RatingAgency,
  RatingOutlook,
  Zone,
} from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatNumber } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { formatPointChange } from "./macro";

const LOCALE = "fr-FR";
const BILLION = 1_000_000_000;
const MILLION = 1_000_000;

interface MetricChoice {
  label: string;
  /** Définition et exemple : glossaire central (EXT-08). */
  glossaryCode: GlossaryCode;
}

/** Libellés et bulles « C'est quoi ? » des chiffres des comptes annuels (ANA-02). */
export const METRIC_LABELS: Record<FundamentalMetric, MetricChoice> = {
  REVENUE: {
    label: "Chiffre d'affaires",
    glossaryCode: "revenue",
  },
  NET_INCOME: {
    label: "Résultat net part du groupe",
    glossaryCode: "net-income",
  },
  DILUTED_EPS: {
    label: "Bénéfice par action (BPA) dilué",
    glossaryCode: "earnings-per-share",
  },
  DIVIDEND_PER_SHARE: {
    label: "Dividende par action",
    glossaryCode: "dividend-per-share",
  },
  FINANCIAL_DEBT: {
    label: "Dette financière",
    glossaryCode: "financial-debt",
  },
  CASH: {
    label: "Trésorerie",
    glossaryCode: "cash",
  },
  EQUITY: {
    label: "Capitaux propres",
    glossaryCode: "shareholders-equity",
  },
  TOTAL_ASSETS: {
    label: "Total de l'actif",
    glossaryCode: "total-assets",
  },
};

const PER_SHARE_METRICS = new Set<FundamentalMetric>(["DILUTED_EPS", "DIVIDEND_PER_SHARE"]);

/** « 47941000000 » USD → « 47,94 Md USD » ; un montant par action → « 3,04 USD ». */
export function formatAccountAmount(
  metric: FundamentalMetric,
  value: string,
  currency: string,
): string {
  const amount = Number(value);
  if (PER_SHARE_METRICS.has(metric)) {
    return `${formatNumber(amount)}\u00a0${currency}`;
  }
  if (Math.abs(amount) >= BILLION) {
    return `${formatNumber(amount / BILLION)}\u00a0Md\u00a0${currency}`;
  }
  return `${formatNumber(amount / MILLION)}\u00a0M\u00a0${currency}`;
}

/** Ce que désigne le dividende publié : « proposé au titre de 2025 », « versé en 2025»… */
export function dividendBasisLabel(basis: DividendBasis, fiscalYear: number): string {
  const year = String(fiscalYear);
  if (basis === "PROPOSED") {
    return `proposé au titre de ${year}`;
  }
  return basis === "PAID" ? `versé en ${year}` : `déclaré en ${year}`;
}

/**
 * Phrase de conversion : seuls les chiffres publiés dans une autre devise que le cours sont
 * nommés (TotalEnergies : BPA en USD, mais dividende déjà en EUR).
 */
export function conversionSentence(equity: EquityFundamentalsResponse): string | null {
  const { price, conversion } = equity;
  if (price === null || conversion === null) {
    return null;
  }
  const foreign = equity.figures.filter(
    (figure) => PER_SHARE_METRICS.has(figure.metric) && figure.currency !== price.currency,
  );
  const [first] = foreign;
  if (first === undefined) {
    return null;
  }
  const names = foreign.map((figure) => (figure.metric === "DILUTED_EPS" ? "BPA" : "Dividende"));
  const plural = foreign.length > 1 ? "s" : "";
  const pair = `${conversion.baseCurrency}/${conversion.quoteCurrency}`;
  return (
    `${names.join(" et ")} publié${plural} en ${first.currency}, ramené${plural} en ` +
    `${price.currency} au cours ${pair} de ${formatNumber(conversion.rate, 4)}.`
  );
}

/**
 * Rapport annuel cité sous les comptes, désigné par la clôture de son exercice : Toyota clôt le
 * 31 mars, Apple fin septembre. À la SEC : 10-K (sociétés américaines) ou 20-F (étrangères).
 */
export function filingLabel(source: string, periodEnd: string): string {
  const closing = formatDate(periodEnd);
  return source === "SEC_EDGAR"
    ? `Rapport annuel de l'exercice clos le ${closing}, déposé à la SEC`
    : `Rapport financier annuel de l'exercice clos le ${closing}, au format européen ESEF`;
}

/** Exercice ancien : un rapport plus récent est déjà dû, la source ne le publie pas encore. */
export function newerReportSentence(periodEnd: string): string {
  return (
    `Ces comptes sont ceux de l'exercice clos le ${formatDate(periodEnd)} : un rapport plus ` +
    "récent devrait déjà être déposé (4 mois au plus après la clôture), mais la source n'en " +
    "publie pas encore les chiffres structurés. Les ratios utilisent ces comptes-ci."
  );
}

/** PER ou levier : « 23,0 » (un rapport, sans unité). */
export function formatMultiple(value: string): string {
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Number(value));
}

/** Rendement ou endettement, décimal → « 2,91 % » ; « 109,49 % ». */
export function formatRatioPercent(value: string): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

/**
 * Ligne « À retenir » d'une action : ce que le cours représente en années de bénéfice, et ce que
 * le dividende rapporte. Null si les ratios au cours manquent.
 */
export function equityTakeaway(name: string, equity: EquityFundamentalsResponse): string | null {
  const { priceEarnings, dividendYield } = equity.ratios;
  if (priceEarnings === null) {
    return null;
  }
  const year = String(equity.fiscalYear);
  const valuation = `Au cours actuel, ${name} vaut ${formatMultiple(priceEarnings)} fois son bénéfice par action de ${year}`;
  if (dividendYield === null) {
    return `${valuation}.`;
  }
  return `${valuation} ; son dividende rapporte ${formatRatioPercent(dividendYield)} par an à ce cours.`;
}

const ZONE_IN_SENTENCE: Record<Zone, string> = {
  US: "américain",
  EA: "de la zone euro",
  GB: "britannique",
  JP: "japonais",
  CH: "suisse",
  TN: "tunisien",
};

const ZONE_IN_SENTENCE_OF: Record<Zone, string> = {
  US: "des États-Unis",
  EA: "de la zone euro",
  GB: "du Royaume-Uni",
  JP: "du Japon",
  CH: "de la Suisse",
  TN: "de la Tunisie",
};

/** Nom de la devise avec son article, pour la phrase « À retenir ». */
const CURRENCY_NAMES: Record<string, string> = {
  USD: "le dollar",
  EUR: "l'euro",
  GBP: "la livre sterling",
  JPY: "le yen",
  CHF: "le franc suisse",
  TND: "le dinar tunisien",
};

/**
 * Ligne « À retenir » d'une paire : la zone qui rémunère le mieux son argent. À risque égal, un
 * écart de taux attire les capitaux vers la devise la mieux rémunérée (« portage »).
 */
export function currencyTakeaway(pair: CurrencyFundamentalsResponse): string | null {
  const differential = pair.policyRateDifferential;
  if (differential === null) {
    return null;
  }
  if (Math.round(differential * 10_000) === 0) {
    return "Les deux banques centrales ont le même taux directeur : l'écart de taux ne favorise aucune des deux devises.";
  }
  const [higher, lower] = differential > 0 ? [pair.base, pair.quote] : [pair.quote, pair.base];
  // Un écart de taux suppose deux zones suivies (un taux directeur publié de chaque côté)
  if (higher.zone === null || lower.zone === null) {
    return null;
  }
  const points = formatPointChange("POLICY_RATE", Math.abs(differential)).replace("+", "");
  return (
    `Le taux directeur ${ZONE_IN_SENTENCE[higher.zone]} dépasse celui ${ZONE_IN_SENTENCE_OF[lower.zone]} de ${points} : ` +
    `à risque égal, placer en ${higher.currency} rapporte plus qu'en ${lower.currency}, ce qui attire les capitaux vers ${CURRENCY_NAMES[higher.currency] ?? higher.currency}.`
  );
}

export const AGENCY_LABELS: Record<RatingAgency, string> = {
  SP_GLOBAL: "S&P Global Ratings",
  MOODYS: "Moody's",
  FITCH: "Fitch Ratings",
};

/** États émetteurs des obligations du catalogue (code ISO 3166 renvoyé par l'API). */
export const ISSUER_COUNTRY_LABELS: Record<string, string> = {
  US: "États-Unis",
  FR: "France",
  DE: "Allemagne",
};

export const OUTLOOK_LABELS: Record<RatingOutlook, string> = {
  POSITIVE: "Positive",
  STABLE: "Stable",
  NEGATIVE: "Négative",
  DEVELOPING: "En évolution",
};

/** Rapports officiels cités sur une fiche de matière première (ADR-014 D5). */
export const REPORT_LABELS: Record<string, { title: string; publication: string }> = {
  US_COMMERCIAL_CRUDE_STOCKS: {
    title: "Stocks commerciaux de pétrole brut des États-Unis (hors réserve stratégique)",
    publication:
      "EIA, Weekly Petroleum Status Report, publié chaque mercredi à 10:30 (heure de New York)",
  },
};

const UNIT_LABELS: Record<string, { one: string; many: string }> = {
  MILLION_BARRELS: { one: "million de barils", many: "millions de barils" },
};

/** « 410,6 millions de barils » : quantité au dixième, avec son unité. */
export function formatReportQuantity(value: string, unit: string): string {
  const label = UNIT_LABELS[unit] ?? { one: unit, many: unit };
  const amount = Math.abs(Number(value));
  return `${formatNumber(value, 1)}\u00a0${amount < 2 ? label.one : label.many}`;
}

/** Variation d'une période à l'autre : « −1,9 million de barils sur la semaine ». */
export function reportChangeSentence(report: OfficialReportResponse): string | null {
  if (report.previousValue === null || report.previousPeriodEnd === null) {
    return null;
  }
  const change = Number(report.value) - Number(report.previousValue);
  const signed = new Intl.NumberFormat("fr-FR", {
    signDisplay: "exceptZero",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(change);
  const label = UNIT_LABELS[report.unit] ?? { one: report.unit, many: report.unit };
  const unit = Math.abs(change) < 2 ? label.one : label.many;
  return `${signed}\u00a0${unit} sur la semaine (${formatNumber(report.previousValue, 1)} au ${formatDate(report.previousPeriodEnd)})`;
}

export const FACTOR_SIDE_LABELS: Record<FactorSide, string> = {
  SUPPLY: "Offre",
  DEMAND: "Demande",
  STOCKS: "Stocks",
  FINANCIAL: "Facteur financier",
};

/**
 * Ligne « À retenir » d'une obligation : son rendement face à son coupon. Sous le pair (prix
 * inférieur à 100), le rendement dépasse le coupon ; au-dessus du pair, il est plus faible.
 */
export function bondTakeaway(
  yieldToMaturity: number | null,
  price: string | null,
  couponRate: string,
  maturityDate: string,
): string | null {
  if (yieldToMaturity === null || price === null) {
    return null;
  }
  const year = maturityDate.slice(0, 4);
  const coupon = Number(couponRate);
  const start = `Au prix de ${formatNumber(price, 3)}, cette obligation rapporte ${formatRatioPercent(String(yieldToMaturity))} par an jusqu'à son échéance en ${year}`;
  const couponText = formatRatioPercent(couponRate);
  if (Number(price) < 100 && yieldToMaturity > coupon) {
    return `${start}, plus que son coupon de ${couponText} : elle se négocie sous le pair (100).`;
  }
  if (Number(price) > 100 && yieldToMaturity < coupon) {
    return `${start}, moins que son coupon de ${couponText} : elle se négocie au-dessus du pair (100).`;
  }
  return `${start}, proche de son coupon de ${couponText}.`;
}
