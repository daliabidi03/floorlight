import { formatNumber } from "@/shared/i18n/format";
import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { formatPrice } from "./price-format";

/** Un chiffre de la séance, avec le terme du glossaire qui l'explique. */
export interface DayFigure {
  label: string;
  code: GlossaryCode;
  value: string;
}

/**
 * Les chiffres de la séance d'un instrument (UI-06), lus dans sa dernière cotation : ouverture, plus
 * haut, plus bas, clôture précédente, volume. Un volume nul n'est pas publié (devises) : il est dit
 * « non disponible », jamais 0.
 */
export function dayFiguresOf(quote: QuoteResponse, tickSize: string): DayFigure[] {
  return [
    { label: "Ouverture", code: "open-price", value: formatPrice(quote.open, tickSize) },
    { label: "Plus haut", code: "day-high", value: formatPrice(quote.high, tickSize) },
    { label: "Plus bas", code: "day-low", value: formatPrice(quote.low, tickSize) },
    {
      label: "Clôture précédente",
      code: "previous-close",
      value: formatPrice(quote.previousClose, tickSize),
    },
    {
      label: "Volume de la séance",
      code: "volume",
      value: quote.volume > 0 ? formatNumber(quote.volume, 0) : "non disponible",
    },
  ];
}
