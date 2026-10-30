import { ASSET_CLASS_LABELS, SECTOR_LABELS } from "@/features/markets/utils/labels";
import type { AdminInstrumentResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatRate } from "@/shared/i18n/format";
import { normalizeForSearch } from "@/shared/lib/search-text";

import { type StatusFilter, matchesStatus } from "./status-filter";

/** Nature d'une source de données (colonne `kind`). */
export const SOURCE_KIND_LABELS: Record<string, string> = {
  MODEL: "Modèle",
  DATASET: "Jeu de données",
  PROVIDER: "Fournisseur",
  RSS: "Flux RSS",
  MACRO: "Statistiques officielles",
  EDITORIAL: "Contenu rédigé",
};

/**
 * Instruments affichés : ceux de l'état choisi dont le symbole, le nom ou le symbole chez le
 * fournisseur contient le texte cherché (sans accents ni majuscules).
 */
export function filterManagedInstruments(
  instruments: AdminInstrumentResponse[],
  query: string,
  status: StatusFilter,
): AdminInstrumentResponse[] {
  const needle = normalizeForSearch(query);
  return instruments.filter(
    (instrument) =>
      matchesStatus(instrument.isActive, status) &&
      (needle === "" ||
        [instrument.symbol, instrument.name, instrument.historySymbol ?? ""].some((text) =>
          normalizeForSearch(text).includes(needle),
        )),
  );
}

/** Caractéristiques de la classe d'actifs, en une ligne. */
export function termsSummary(instrument: AdminInstrumentResponse): string {
  const terms = instrument.terms;
  switch (instrument.assetClass) {
    case "EQUITY":
      return terms.sector === null || terms.sector === undefined
        ? ASSET_CLASS_LABELS.EQUITY.singular
        : SECTOR_LABELS[terms.sector];
    case "COMMODITY":
      return terms.unit === null || terms.unit === undefined ? "—" : `Cotée par ${terms.unit}`;
    case "FOREX":
      return `${terms.baseCurrency ?? "?"} / ${terms.quoteCurrency ?? "?"}`;
    case "BOND": {
      const coupon =
        terms.couponRate === null || terms.couponRate === undefined
          ? "?"
          : formatRate(terms.couponRate);
      const maturity =
        terms.maturityDate === null || terms.maturityDate === undefined
          ? "?"
          : formatDate(terms.maturityDate);
      return `Coupon ${coupon}, échéance ${maturity}`;
    }
    case "INDEX":
      return "Non négociable : point de comparaison";
  }
}

/** Pourcentage saisi → taux décimal envoyé au serveur (2,5 → « 0.025 »), sans reste binaire. */
export function rateFromPercent(percent: number): string {
  return String(Math.round(percent * 10_000) / 1_000_000);
}
