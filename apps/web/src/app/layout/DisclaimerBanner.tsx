import { Info } from "lucide-react";

import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";

import { disclaimerText, shortDisclaimerText } from "./disclaimer";

/**
 * Avertissement toujours visible (NFR-10) : d'où viennent les prix dans le mode actif, argent
 * virtuel, aucun conseil en investissement. Sans état du marché connu, un texte neutre.
 */
export function DisclaimerBanner({ status }: { status: MarketStatusResponse | null }) {
  return (
    <p
      role="note"
      className="flex items-center justify-center gap-2 border-b border-border bg-surface-2 px-4 py-1.5 text-center text-xs text-text-muted"
    >
      <Info size={14} aria-hidden="true" className="shrink-0" />
      <span className="hidden md:inline">{disclaimerText(status)}</span>
      <span className="md:hidden">{shortDisclaimerText(status)}</span>
    </p>
  );
}
