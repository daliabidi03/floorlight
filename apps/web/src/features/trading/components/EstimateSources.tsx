import { formatClock, formatPlainNumber } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { formatPrice } from "@/features/markets/utils/price-format";
import { SOURCE_LABELS } from "@/features/markets/utils/labels";

import { useOrderBook } from "../hooks/useOrderBook";

/**
 * D'où viennent les valeurs de l'estimation (EXT-74) : le dernier prix, sa source et son heure,
 * puis les réglages du modèle d'exécution qui l'ont transformé (fourchette, frais, glissement).
 * Lu dans le carnet de l'instrument : la même requête, déjà en cache.
 */
export function EstimateSources({ symbol }: { symbol: string }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { book } = useOrderBook(symbol);
  if (book === null) {
    return null;
  }
  const origin =
    book.priceOrigin === "REAL_DELAYED" && book.priceProvider === "BCT"
      ? "cours officiel de la BCT"
      : SOURCE_LABELS[book.priceOrigin];
  const { model } = book;
  return (
    <p className="mt-3 text-xs text-text-muted">
      <span className="font-medium text-text">D'où viennent ces valeurs : </span>
      dernier prix {formatPrice(book.lastPrice, book.tickSize)} {book.currency} ({origin}, à{" "}
      {formatClock(book.quotedAt, timezone)}) ; fourchette de {formatPlainNumber(model.spreadBps)}{" "}
      pb et frais de {formatPlainNumber(model.commissionBps)} pb, réglages du modèle d'exécution
      pour cet instrument ; glissement selon la taille de l'ordre (k ={" "}
      {formatPlainNumber(model.impactCoefficient)}, volume quotidien moyen{" "}
      {formatPlainNumber(model.averageDailyVolume, 0)}).
    </p>
  );
}
