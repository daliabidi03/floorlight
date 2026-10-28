import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatAmount } from "@/shared/i18n/currencies";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  CorrelationResponse,
  LossResponse,
  LossResponseMethod,
  PortfolioRiskResponse,
} from "@/shared/lib/api/generated/core-api";
import type { GlossaryCode } from "@/shared/lib/glossary";

/** Les trois méthodes de VaR (F-RSK-02 à 04), dans l'ordre où on les explique. */
export const VAR_METHODS: Record<
  LossResponseMethod,
  { label: string; glossaryCode: GlossaryCode; basis: string }
> = {
  HISTORICAL: {
    label: "Historique",
    glossaryCode: "historical-var",
    basis: "les pires séances réellement observées",
  },
  PARAMETRIC: {
    label: "Paramétrique",
    glossaryCode: "parametric-var",
    basis: "une loi normale de même moyenne et de même volatilité",
  },
  MONTE_CARLO: {
    label: "Monte Carlo",
    glossaryCode: "monte-carlo-var",
    basis: "10 000 séances tirées au hasard, corrélations comprises",
  },
};

/** Zones des taux directeurs (market-engine, macro) en toutes lettres. */
export const ZONE_NAMES: Record<string, string> = {
  US: "États-Unis",
  EA: "zone euro",
  GB: "Royaume-Uni",
  JP: "Japon",
  CH: "Suisse",
};

/** Titre d'une VaR, toujours avec son niveau de confiance et son horizon (CLAUDE.md §9). */
export function varTitle(risk: Pick<PortfolioRiskResponse, "confidence" | "horizonDays">): string {
  const days = risk.horizonDays;
  return `VaR ${formatRate(risk.confidence, 0)} à ${String(days)} jour${days > 1 ? "s" : ""}`;
}

export function historicalLoss(risk: PortfolioRiskResponse): LossResponse | undefined {
  return risk.losses.find((loss) => loss.method === "HISTORICAL");
}

/** Matrice symétrique des corrélations, diagonale à 1, à partir des paires du serveur. */
export function correlationMatrix(
  symbols: string[],
  pairs: CorrelationResponse[],
): (number | null)[][] {
  const coefficients = new Map(
    pairs.flatMap((pair) => [
      [`${pair.first}|${pair.second}`, pair.coefficient],
      [`${pair.second}|${pair.first}`, pair.coefficient],
    ]),
  );
  return symbols.map((row) =>
    symbols.map((column) => (row === column ? 1 : (coefficients.get(`${row}|${column}`) ?? null))),
  );
}

/** Paire la plus liée, dans un sens ou dans l'autre ; aucune sans coefficient connu. */
export function strongestPair(pairs: CorrelationResponse[]): CorrelationResponse | null {
  let strongest: CorrelationResponse | null = null;
  for (const pair of pairs) {
    if (
      pair.coefficient !== null &&
      (strongest?.coefficient == null ||
        Math.abs(pair.coefficient) > Math.abs(strongest.coefficient))
    ) {
      strongest = pair;
    }
  }
  return strongest;
}

/**
 * Phrase « À retenir » : la VaR historique dite en séances (« 19 séances sur 20 ») et la pire baisse
 * depuis un sommet, pour la composition d'aujourd'hui rejouée sur la période.
 */
export function summarizeRisk(risk: PortfolioRiskResponse, currency: ReferenceCurrency): string {
  const loss = historicalLoss(risk);
  if (loss === undefined || risk.maxDrawdown === null) {
    return "les indicateurs apparaîtront dès que l'historique commun de vos instruments sera assez long.";
  }
  const sessions = Math.round(1 / (1 - risk.confidence));
  return `avec la composition d'aujourd'hui, ${String(sessions - 1)} séances sur ${String(sessions)} de la période auraient perdu moins de ${formatAmount(loss.valueAtRisk, currency)} (${formatRate(loss.valueAtRiskRatio, 2)} du portefeuille) ; la pire baisse depuis un sommet aurait été de ${formatRate(risk.maxDrawdown, 1)}.`;
}

/** En dessous, en valeur absolue, deux séries sont dites presque sans lien (corrélation faible). */
export const WEAK_CORRELATION = 0.3;

/** Coefficient signé à deux décimales : « +0,82 », « −0,04 », « 0,00 ». */
export function signedCoefficient(coefficient: number): string {
  const text = formatNumber(Math.abs(coefficient), 2);
  if (text === formatNumber(0, 2)) {
    return text;
  }
  return coefficient > 0 ? `+${text}` : `−${text}`;
}

/** Phrase « À retenir » des corrélations : la paire la plus liée, ou des positions peu liées. */
export function summarizeCorrelations(pairs: CorrelationResponse[]): string | null {
  const strongest = strongestPair(pairs);
  if (strongest?.coefficient == null) {
    return null;
  }
  const coefficient = strongest.coefficient;
  if (Math.abs(coefficient) < WEAK_CORRELATION) {
    return `vos positions sont presque sans lien entre elles (au plus ${signedCoefficient(coefficient)}, entre ${strongest.first} et ${strongest.second}) : leurs risques se compensent en partie, c'est l'effet de la diversification.`;
  }
  const pair = `${strongest.first} et ${strongest.second} (${signedCoefficient(coefficient)})`;
  return coefficient > 0
    ? `les plus liés : ${pair} ; ils montent et baissent souvent ensemble, leurs risques s'additionnent.`
    : `les plus liés : ${pair} ; ils bougent souvent en sens contraire, leurs risques se compensent.`;
}
