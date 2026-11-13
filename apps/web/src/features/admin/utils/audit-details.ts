import { ORDER_TYPE_LABELS, SIDE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";

import { audienceLabelOf } from "./announcement-audience";
import { CHANGE_SEPARATOR, settingLabel, settingValue } from "./settings-history";

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const AMOUNT = /^-?\d+(\.\d+)?$/;

const DETAIL_LABELS: Record<string, string> = {
  active: "Version active",
  audience: "Public",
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
  if (name === "type" && isKnownCode(ORDER_TYPE_LABELS, value)) {
    return ORDER_TYPE_LABELS[value];
  }
  if (ISO_INSTANT.test(value)) {
    return formatDateTime(value);
  }
  return NUMERIC_DETAILS.has(name) && AMOUNT.test(value) ? formatPlainNumber(value) : value;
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
  return `${DETAIL_LABELS[name] ?? settingLabel(name)} : ${readableValue(name, value)}`;
}
