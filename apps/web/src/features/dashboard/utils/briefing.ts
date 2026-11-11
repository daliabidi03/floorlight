import type { LiveQuote } from "@/features/markets/api/quote-store";
import { eventLabel } from "@/features/markets/utils/calendar";
import { LIGHT_LABELS } from "@/features/portfolios/utils/limit-labels";
import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDate, formatDateTime, formatPercent } from "@/shared/i18n/format";
import type {
  PortfolioRiskLightResponse,
  PositionResponse,
  RiskAlertResponse,
  SinceLastVisitResponse,
} from "@/shared/lib/api/generated/core-api";
import type { EconomicEventResponse } from "@/shared/lib/api/generated/market-engine";

export type BriefingTone = "alert" | "gain" | "loss" | "neutral";

/** Une ligne du résumé : le fait, en quelques mots, puis l'action à faire. */
export interface BriefingItem {
  key: "alert" | "visit" | "mover" | "risk" | "event" | "recommendation";
  /** Ce dont parle le chiffre (un symbole), écrit sans la couleur du chiffre. */
  subject?: string;
  lead: string;
  /** Un chiffre ou une date, en chasse fixe ; sinon un mot. */
  isFigure: boolean;
  text: string;
  tone: BriefingTone;
  action: { label: string; to: string };
}

export interface BriefingFacts {
  portfolioId: string;
  alerts: RiskAlertResponse[] | null;
  sinceVisit: SinceLastVisitResponse | null;
  positions: PositionResponse[] | null;
  quotes: Record<string, LiveQuote>;
  events: EconomicEventResponse[];
  recommendationAt: string | null;
  riskLight: Pick<PortfolioRiskLightResponse, "light" | "score"> | null;
  now: Date;
  timezone: string;
}

function signed(amount: string, currency: ReferenceCurrency): string {
  const text = formatAmount(amount, currency);
  return Number(amount) > 0 ? `+${text}` : text;
}

function toneOf(value: number): BriefingTone {
  if (value === 0) {
    return "neutral";
  }
  return value > 0 ? "gain" : "loss";
}

function plural(count: number, one: string, many: string): string {
  return `${String(count)} ${count > 1 ? many : one}`;
}

/** Une limite dépassée passe avant tout : elle demande une décision. */
function alertItem(facts: BriefingFacts): BriefingItem | null {
  const open = (facts.alerts ?? []).filter(
    (alert) => alert.isOpen && alert.acknowledgedAt === null,
  );
  const [first] = open;
  if (first === undefined) {
    return null;
  }
  return {
    key: "alert",
    lead: plural(open.length, "alerte", "alertes"),
    isFigure: false,
    text: open.length === 1 ? first.message : "Des limites de risque sont dépassées.",
    tone: "alert",
    action: { label: "Voir les alertes", to: `/portfolios/${facts.portfolioId}` },
  };
}

function visitItem({ sinceVisit, timezone }: BriefingFacts): BriefingItem | null {
  if (sinceVisit?.previousVisitAt === null || sinceVisit === null) {
    return null;
  }
  const when = formatDateTime(sinceVisit.previousVisitAt, timezone);
  const trades = plural(sinceVisit.tradeCount, "ordre exécuté", "ordres exécutés");
  return {
    key: "visit",
    lead: signed(sinceVisit.valueChange, sinceVisit.referenceCurrency),
    isFigure: true,
    text: `depuis votre visite du ${when}, ${trades}.`,
    tone: toneOf(Number(sinceVisit.valueChange)),
    action: { label: "Voir l'historique", to: "/transactions" },
  };
}

/** La position qui bouge le plus, sur ses cours réels : un cours simulé ne dit rien du jour. */
function moverItem({ positions, quotes }: BriefingFacts): BriefingItem | null {
  const moves = (positions ?? [])
    .map((position) => quotes[position.symbol]?.quote)
    .filter((quote) => quote !== undefined && quote.source !== "SIMULATED");
  const [strongest] = [...moves].sort(
    (left, right) =>
      Math.abs(Number(right?.changeRatio ?? 0)) - Math.abs(Number(left?.changeRatio ?? 0)),
  );
  if (strongest === undefined) {
    return null;
  }
  const ratio = Number(strongest.changeRatio);
  return {
    key: "mover",
    subject: strongest.symbol,
    lead: formatPercent(ratio, 2),
    isFigure: true,
    text: "votre position qui bouge le plus aujourd'hui.",
    tone: toneOf(ratio),
    action: { label: "Ouvrir la fiche", to: `/markets/${strongest.symbol}` },
  };
}

const LIGHT_TONES: Record<PortfolioRiskLightResponse["light"], BriefingTone> = {
  GREEN: "gain",
  ORANGE: "alert",
  RED: "loss",
};

/** Le feu du portefeuille tel qu'il est : inutile quand une alerte le dit déjà. */
function riskItem({ riskLight, alerts, portfolioId }: BriefingFacts): BriefingItem | null {
  const hasOpenAlert = (alerts ?? []).some((alert) => alert.isOpen);
  if (riskLight === null || hasOpenAlert) {
    return null;
  }
  return {
    key: "risk",
    lead: LIGHT_LABELS[riskLight.light],
    isFigure: false,
    text: `score de risque de ${String(riskLight.score)} sur 100.`,
    tone: LIGHT_TONES[riskLight.light],
    action: { label: "Voir le risque", to: `/portfolios/${portfolioId}` },
  };
}

function isUpcoming(event: EconomicEventResponse, now: Date): boolean {
  return new Date(event.startsAt ?? `${event.day}T23:59:59Z`) > now;
}

function eventItem({ events, now, timezone }: BriefingFacts): BriefingItem | null {
  const next = events.find((event) => isUpcoming(event, now));
  if (next === undefined) {
    return null;
  }
  return {
    key: "event",
    lead: next.startsAt === null ? formatDate(next.day) : formatDateTime(next.startsAt, timezone),
    isFigure: true,
    text: `${eventLabel(next)}, la prochaine échéance.`,
    tone: "neutral",
    action: { label: "Voir le calendrier", to: "/markets#economie" },
  };
}

function recommendationItem(facts: BriefingFacts): BriefingItem | null {
  if (facts.recommendationAt === null) {
    return (facts.positions ?? []).length === 0
      ? null
      : {
          key: "recommendation",
          lead: "Rééquilibrage",
          isFigure: false,
          text: "aucune proposition en cours.",
          tone: "neutral",
          action: { label: "Demander", to: `/portfolios/${facts.portfolioId}` },
        };
  }
  return {
    key: "recommendation",
    lead: "Proposition prête",
    isFigure: false,
    text: `un rééquilibrage calculé le ${formatDate(facts.recommendationAt)}.`,
    tone: "neutral",
    action: { label: "Voir la proposition", to: `/portfolios/${facts.portfolioId}` },
  };
}

/** Ce qui compte maintenant, du plus urgent au plus calme ; une ligne par fait connu. */
export function briefingItems(facts: BriefingFacts): BriefingItem[] {
  return [
    alertItem(facts),
    visitItem(facts),
    moverItem(facts),
    riskItem(facts),
    eventItem(facts),
    recommendationItem(facts),
  ].filter((item) => item !== null);
}
