import { ASSET_CLASS_LABELS, MODE_LABELS } from "@/features/markets/utils/labels";
import type { AuditLogEntryResponse } from "@/shared/lib/api/generated/core-api";
import type {
  AssetClass,
  MarketMode,
  ParameterName,
} from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatNumber, formatPlainNumber } from "@/shared/i18n/format";

import type { SettingChange } from "../components/ChangeReview";
import { EXECUTION_FIELDS, type ExecutionField } from "./execution-parameters";
import { PARAMETER_DISPLAY, formatParameter } from "./model-parameters";

/** Ce que market-engine écrit quand une valeur était vide (date de rejeu jamais choisie). */
const NO_VALUE = "—";
/** Un changement s'écrit « avant → après » ; les autres détails (service émetteur, horodatage
 * ajoutés par core-api à réception) ne sont pas des réglages. */
export const CHANGE_SEPARATOR = " → ";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const ENGINE_SETTING_LABELS: Record<string, string> = {
  mode: "Mode des données",
  replaySpeed: "Vitesse du rejeu",
  replayStartDate: "Date de départ du rejeu",
};

function isParameterName(key: string): key is ParameterName {
  return key in PARAMETER_DISPLAY;
}

function isExecutionField(key: string): key is ExecutionField {
  return key in EXECUTION_FIELDS;
}

function isMarketMode(value: string): value is MarketMode {
  return value in MODE_LABELS;
}

function isAssetClass(value: string): value is AssetClass {
  return value in ASSET_CLASS_LABELS;
}

/** Le nom lisible d'un réglage, tel que l'écran le montre. */
export function settingLabel(key: string): string {
  if (isParameterName(key)) {
    return PARAMETER_DISPLAY[key].label;
  }
  if (isExecutionField(key)) {
    return EXECUTION_FIELDS[key].label;
  }
  return ENGINE_SETTING_LABELS[key] ?? key;
}

/** Une valeur du journal (unité du moteur) dans l'unité de l'écran : « 0.19 » → « 19,00 % ». */
export function settingValue(key: string, raw: string): string {
  if (raw === NO_VALUE || raw === "") {
    return "aucune";
  }
  if (key === "mode") {
    return isMarketMode(raw) ? MODE_LABELS[raw] : raw;
  }
  if (key === "replaySpeed") {
    return `×${raw}`;
  }
  if (key === "replayStartDate") {
    return ISO_DAY.test(raw) ? formatDate(raw) : raw;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return raw;
  }
  if (isParameterName(key)) {
    // Le journal ne dit pas la devise d'un prix d'équilibre : le nombre seul
    return PARAMETER_DISPLAY[key].unit === "price"
      ? formatNumber(value, 2)
      : formatParameter(key, value, "");
  }
  return isExecutionField(key) ? formatPlainNumber(raw) : raw;
}

/** Les changements d'une ligne du journal : « volatility : 0.19 → 0.25 », rendus lisibles. */
export function settingChangesOf(entry: AuditLogEntryResponse): SettingChange[] {
  return Object.entries(entry.details)
    .filter(([, text]) => text.includes(CHANGE_SEPARATOR))
    .map(([key, text]) => {
      const [before = "", after = ""] = text.split(CHANGE_SEPARATOR);
      return {
        label: settingLabel(key),
        before: settingValue(key, before),
        after: settingValue(key, after),
      };
    });
}

/** Ce que la ligne a réglé : toute la plateforme, un instrument, une courbe, une classe. */
export function settingTargetOf(entry: AuditLogEntryResponse): string {
  const id = entry.targetId ?? "";
  switch (entry.targetType) {
    case "ENGINE_SETTINGS":
      return "Mode des données et rejeu";
    case "INSTRUMENT":
      return `Modèle de prix : ${entry.targetDisplayName ?? id}`;
    case "YIELD_CURVE":
      return `Courbe des taux en ${id}`;
    case "ASSET_CLASS":
      return `Coûts d'exécution : ${isAssetClass(id) ? ASSET_CLASS_LABELS[id].plural : id}`;
    default:
      return entry.targetDisplayName ?? id;
  }
}
