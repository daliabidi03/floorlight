import { Info } from "lucide-react";

import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";

import { disclaimerText, shortDisclaimerText } from "./disclaimer";

/**
 * Avertissement toujours visible (NFR-10) : d'où viennent les prix dans le mode actif, argent
 * virtuel, aucun conseil en investissement. Sans état du marché connu, un texte neutre.
 *
 * Le texte complet ne tient sur une ligne qu'à partir de 1 280 px (mesuré le 14/11/2026, barre
 * latérale ouverte) : en dessous, il passerait sur deux lignes à l'arrivée de l'état du marché et
 * tout l'écran descendrait de 18 px. Jusque-là, le texte court, qui tient toujours sur une ligne.
 */
export function DisclaimerBanner({ status }: { status: MarketStatusResponse | null }) {
  return (
    <p
      role="note"
      className="flex items-center justify-center gap-2 border-b border-border bg-surface-2 px-4 py-(--banner-padding-y) text-center text-xs text-text-muted"
    >
      <Info size={14} aria-hidden="true" className="shrink-0" />
      <span className="hidden xl:inline">{disclaimerText(status)}</span>
      <span className="xl:hidden">{shortDisclaimerText(status)}</span>
    </p>
  );
}
