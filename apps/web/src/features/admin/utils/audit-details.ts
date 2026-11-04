import { ORDER_TYPE_LABELS, SIDE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";

import { CHANGE_SEPARATOR, settingLabel, settingValue } from "./settings-history";

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const AMOUNT = /^-?\d+(\.\d+)?$/;

const DETAIL_LABELS: Record<string, string> = {
  cashAfter: "Liquidités après",
  checkedCount: "Lignes vérifiées",
  commission: "Frais",
  currency: "Devise",
  endsAt: "Fin",
  from: "Origine",
  initialCapital: "Capital de départ",
  isActive: "Actif",
  isIntact: "Intact",
  limits: "Limites",
  name: "Nom",
  occurredAt: "Survenu le",
  orderId: "Ordre",
  portfolioId: "Portefeuille",
  position: "Position",
  price: "Prix",
  publisher: "Éditeur",
  quantity: "Quantité",
  realizedPnl: "P&L réalisé",
  reason: "Motif",
  rows: "Lignes",
  service: "Service",
  side: "Sens",
  startsAt: "Début",
  symbol: "Symbole",
  title: "Titre",
  trigger: "Déclencheur",
  type: "Type",
  version: "Version",
};

/** Noms dont la valeur est un montant ou une quantité, à écrire à la française. */
const NUMERIC_DETAILS = new Set([
  "cashAfter",
  "commission",
  "initialCapital",
  "price",
  "quantity",
  "realizedPnl",
]);

const BOOLEANS: Record<string, string> = { true: "oui", false: "non" };

function isKnownCode<T extends string>(codes: Record<T, string>, value: string): value is T {
  return value in codes;
}

function readableValue(name: string, value: string): string {
  if (BOOLEANS[value] !== undefined) {
    return BOOLEANS[value];
  }
  if (name === "side" && isKnownCode(SIDE_LABELS, value)) {
    return SIDE_LABELS[value];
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
