import type {
  CurrencyFundamentalsResponse,
  DividendBasis,
  FactorSide,
  EquityFundamentalsResponse,
  FundamentalMetric,
  RatingAgency,
  RatingOutlook,
  Zone,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";

import { formatPointChange } from "./macro";

const LOCALE = "fr-FR";
const BILLION = 1_000_000_000;
const MILLION = 1_000_000;

interface MetricChoice {
  label: string;
  definition: string;
  example: string;
}

/** Libellés et bulles « C'est quoi ? » des chiffres des comptes annuels (ANA-02). */
export const METRIC_LABELS: Record<FundamentalMetric, MetricChoice> = {
  REVENUE: {
    label: "Chiffre d'affaires",
    definition: "Total des ventes de l'année, avant toute dépense.",
    example: "47,94 Md USD : Coca-Cola a vendu pour 47,94 milliards de dollars en 2025.",
  },
  NET_INCOME: {
    label: "Résultat net part du groupe",
    definition:
      "Bénéfice de l'année qui revient aux actionnaires, après toutes les dépenses et les impôts.",
    example: "13,11 Md USD de bénéfice sur 47,94 Md USD de ventes : 27 USD gagnés pour 100 vendus.",
  },
  DILUTED_EPS: {
    label: "Bénéfice par action (BPA) dilué",
    definition:
      "Résultat net divisé par le nombre d'actions, en comptant celles qui pourraient être créées (options, actions gratuites).",
    example: "3,04 USD : chaque action Coca-Cola a « gagné » 3,04 USD en 2025.",
  },
  DIVIDEND_PER_SHARE: {
    label: "Dividende par action",
    definition: "Part du bénéfice versée en argent à chaque actionnaire, pour une action détenue.",
    example: "2,04 USD par action : 100 actions ont rapporté 204 USD en 2025.",
  },
  FINANCIAL_DEBT: {
    label: "Dette financière",
    definition: "Argent emprunté par la société : prêts bancaires et obligations émises.",
    example: "45,49 Md USD à rembourser, à court et à long terme.",
  },
  CASH: {
    label: "Trésorerie",
    definition: "Argent disponible tout de suite sur les comptes de la société.",
    example: "10,27 Md USD : de quoi rembourser une partie de la dette sans attendre.",
  },
  EQUITY: {
    label: "Capitaux propres",
    definition:
      "Ce qui appartient aux actionnaires : ce que vaut la société dans ses comptes, une fois ses dettes retirées.",
    example: "32,17 Md USD de capitaux propres pour 45,49 Md USD de dette.",
  },
  TOTAL_ASSETS: {
    label: "Total de l'actif",
    definition: "Tout ce que la société possède : pour une banque, surtout les prêts accordés.",
    example: "4 424,90 Md USD pour JPMorgan Chase fin 2025.",
  },
};

export const RATIO_EXPLANATIONS = {
  priceEarnings: {
    term: "PER (cours / bénéfice)",
    definition:
      "Combien d'années de bénéfice actuel le cours représente : plus il est élevé, plus le marché attend de croissance.",
    example: "un cours de 70 USD pour un BPA de 3,04 USD donne un PER de 23,0.",
  },
  dividendYield: {
    term: "Rendement du dividende",
    definition:
      "Dividende par action divisé par le cours : ce que l'action rapporte en argent par an.",
    example: "2,04 USD de dividende pour un cours de 70 USD : 2,91 % par an.",
  },
  gearing: {
    term: "Endettement (dette nette / capitaux propres)",
    definition:
      "Dette financière moins la trésorerie, rapportée aux capitaux propres. Négatif : la société a plus de trésorerie que de dette.",
    example: "(45,49 - 10,27) / 32,17 = 109 % : la dette nette dépasse les capitaux propres.",
  },
  bankLeverage: {
    term: "Levier bancaire (actif / capitaux propres)",
    definition:
      "Pour une banque, les dettes sont l'activité elle-même (dépôts, financements) : on regarde plutôt combien d'actifs chaque dollar de fonds propres porte.",
    example: "4 424,90 / 362,44 = 12,2 : 12,2 USD d'actifs pour 1 USD de fonds propres.",
  },
} as const;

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

/** Rapport annuel cité sous les comptes : « rapport 10-K à la SEC » ou « rapport ESEF ». */
export function filingLabel(source: string, fiscalYear: number): string {
  const year = String(fiscalYear);
  return source === "SEC_EDGAR"
    ? `Rapport annuel ${year} déposé à la SEC (formulaire 10-K)`
    : `Rapport financier annuel ${year} au format européen ESEF`;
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
};

const ZONE_IN_SENTENCE_OF: Record<Zone, string> = {
  US: "des États-Unis",
  EA: "de la zone euro",
  GB: "du Royaume-Uni",
  JP: "du Japon",
  CH: "de la Suisse",
};

/** Nom de la devise avec son article, pour la phrase « À retenir ». */
const CURRENCY_NAMES: Record<string, string> = {
  USD: "le dollar",
  EUR: "l'euro",
  GBP: "la livre sterling",
  JPY: "le yen",
  CHF: "le franc suisse",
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

export const FACTOR_SIDE_LABELS: Record<FactorSide, string> = {
  SUPPLY: "Offre",
  DEMAND: "Demande",
  STOCKS: "Stocks",
  FINANCIAL: "Facteur financier",
};

export const BOND_EXPLANATIONS = {
  yieldToMaturity: {
    term: "Rendement actuariel",
    definition:
      "Taux annuel qui, appliqué à tous les flux restants (coupons et remboursement), redonne le prix payé : ce que rapporte l'obligation par an si on la garde jusqu'à l'échéance.",
    example:
      "achetée 98 pour 100, une obligation à 4 % sur 2 ans rapporte 5,08 % par an : les coupons, plus le gain de 2 au remboursement.",
  },
  rating: {
    term: "Notation de l'émetteur",
    definition:
      "Avis d'une agence sur la capacité de l'État à rembourser. AAA (S&P, Fitch) ou Aaa (Moody's) est la meilleure note ; chaque cran plus bas (AA+, AA, AA-…) signale un risque un peu plus grand.",
    example:
      "une perspective négative annonce une baisse possible de la note dans les 12 à 24 mois.",
  },
} as const;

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
