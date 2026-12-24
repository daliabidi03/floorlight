import { ROLE_LABELS } from "@/features/auth/utils/roles";
import { ORDER_TYPE_LABELS, SIDE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatNumber, formatPlainNumber } from "@/shared/i18n/format";

import { audienceLabelOf } from "./announcement-audience";
import { CHANGE_SEPARATOR, settingLabel, settingValue } from "./settings-history";

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const AMOUNT = /^-?\d+(\.\d+)?$/;
/** Un montant suivi de sa devise, tel que core-api l'écrit : « 0.46785000 USD ». */
const AMOUNT_WITH_CURRENCY = /^(-?\d+(?:\.\d+)?) ([A-Z]{3})$/;
/** Assez pour ne jamais arrondir un montant du journal. */
const MAX_AMOUNT_DECIMALS = 8;
const PERCENT = 100;

const DETAIL_LABELS: Record<string, string> = {
  active: "Version active",
  after: "Après",
  audience: "Public",
  before: "Avant",
  cashAfter: "Liquidités après",
  cashBefore: "Liquidités avant",
  checkedCount: "Lignes vérifiées",
  chosen: "Version retenue",
  clients: "Clients",
  cohort: "Cohorte",
  commission: "Frais",
  course: "Parcours",
  currency: "Devise",
  endsAt: "Fin",
  firstDay: "Premier jour",
  from: "Origine",
  initialCapital: "Capital de départ",
  isActive: "Actif",
  isIntact: "Intact",
  kind: "Genre",
  lastDay: "Dernier jour",
  licence: "Licence",
  limitPrice: "Cours limite",
  limits: "Limites",
  mlflowRun: "Entraînement",
  name: "Nom",
  objective: "Objectif",
  occurredAt: "Survenu le",
  orange: "orange",
  orderId: "Ordre",
  ordersAccepted: "Ordres acceptés",
  phases: "Phases",
  portfolioId: "Portefeuille",
  position: "Position",
  positionsRemoved: "Positions retirées",
  price: "Prix",
  publisher: "Éditeur",
  quantity: "Quantité",
  realizedPnl: "P&L réalisé",
  red: "rouge",
  reason: "Motif",
  recipients: "Destinataires",
  rows: "Lignes",
  service: "Service",
  sessions: "Séances",
  side: "Sens",
  startsAt: "Début",
  stopLoss: "Stop-loss",
  stopPrice: "Seuil de déclenchement",
  symbol: "Symbole",
  takeProfit: "Take-profit",
  text: "Texte",
  title: "Titre",
  total: "Total",
  trailingPercent: "Stop suiveur",
  trigger: "Déclencheur",
  type: "Type",
  version: "Version",
};

/** Les seuils d'une zone (rouge, orange) : un ratio écrit en pourcentage, « rouge 10 % » (EXT-242). */
const ZONE_THRESHOLDS = new Set(["red", "orange"]);

/** Les services de la plateforme, par leur nom en clair : jamais un identifiant technique. */
const SERVICE_NAMES: Record<string, string> = {
  "core-api": "cœur métier",
  "market-engine": "moteur de marché",
  "ai-service": "service d'IA",
  "risk-lab": "Risk Lab",
  gateway: "passerelle",
};

/** Noms dont la valeur est un montant ou une quantité, à écrire à la française. */
const NUMERIC_DETAILS = new Set([
  "cashAfter",
  "cashBefore",
  "commission",
  "initialCapital",
  "limitPrice",
  "price",
  "quantity",
  "realizedPnl",
  "stopLoss",
  "stopPrice",
  "takeProfit",
]);

const BOOLEANS: Record<string, string> = { true: "oui", false: "non" };

function isKnownCode<T extends string>(codes: Record<T, string>, value: string): value is T {
  return value in codes;
}

/** Une liste de codes de rôles (« ANALYST,TRADER ») en français ; nulle si ce n'en est pas une. */
function rolesOf(value: string): string | null {
  const codes = value.split(",").filter((code) => code !== "");
  if (codes.length === 0 || !codes.every((code) => code in ROLE_LABELS)) {
    return null;
  }
  return codes.map((code) => ROLE_LABELS[code]).join(", ");
}

function readableValue(name: string, value: string): string {
  if (value === "null") {
    return "aucun";
  }
  if (BOOLEANS[value] !== undefined) {
    return BOOLEANS[value];
  }
  if (name === "side" && isKnownCode(SIDE_LABELS, value)) {
    return SIDE_LABELS[value];
  }
  if (name === "audience") {
    return audienceLabelOf(value);
  }
  if ((name === "before" || name === "after") && rolesOf(value) !== null) {
    return rolesOf(value) ?? value;
  }
  if (name === "service") {
    return SERVICE_NAMES[value] ?? value;
  }
  if (name === "type" && isKnownCode(ORDER_TYPE_LABELS, value)) {
    return ORDER_TYPE_LABELS[value];
  }
  if (ISO_INSTANT.test(value)) {
    return formatDateTime(value);
  }
  if (!NUMERIC_DETAILS.has(name)) {
    return value;
  }
  const [, amount, currency] = AMOUNT_WITH_CURRENCY.exec(value) ?? [];
  if (amount !== undefined && currency !== undefined) {
    return `${formatPlainNumber(amount, MAX_AMOUNT_DECIMALS)} ${currency}`;
  }
  return AMOUNT.test(value) ? formatPlainNumber(value) : value;
}

/**
 * Un détail du journal en une ligne lisible : « Mode des données : Simulé → Réel différé ». La ligne
 * ouverte en entier garde les valeurs brutes, telles qu'elles sont chaînées.
 */
export function auditDetailText(name: string, value: string): string {
  if (value.includes(CHANGE_SEPARATOR)) {
    const [before = "", after = ""] = value.split(CHANGE_SEPARATOR);
    const change = `${settingValue(name, before)}${CHANGE_SEPARATOR}${settingValue(name, after)}`;
    return `${settingLabel(name)} : ${change}`;
  }
  if (ZONE_THRESHOLDS.has(name) && AMOUNT.test(value)) {
    return `${DETAIL_LABELS[name] ?? name} ${formatNumber(Number(value) * PERCENT, 0, 1)} %`;
  }
  return `${DETAIL_LABELS[name] ?? settingLabel(name)} : ${readableValue(name, value)}`;
}
