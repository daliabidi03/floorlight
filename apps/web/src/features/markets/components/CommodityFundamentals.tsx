import { ExternalLink } from "lucide-react";

import type { CommodityFundamentalsResponse } from "@/shared/lib/api/generated/market-engine";

import { TermLabel } from "@/shared/ui/TermLabel";

import { FACTOR_SIDE_LABELS } from "../utils/fundamentals";

/**
 * Fiche fondamentale d'une matière première (ANA-02) : les facteurs d'offre et de demande qui
 * font bouger son prix, chacun avec la publication à suivre.
 */
export function CommodityFundamentals({
  commodity,
  name,
}: {
  commodity: CommodityFundamentalsResponse;
  name: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">
        <TermLabel label="Offre et demande" code="supply-demand" /> : ce qui fait bouger le prix,
        facteur par facteur.
      </p>
      <ul
        aria-label={`Facteurs d'offre et de demande : ${name}`}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        {commodity.factors.map((factor) => (
          <li
            key={factor.title}
            className="flex flex-col gap-2 rounded-card border border-border bg-surface-2 p-4"
          >
            <p className="text-xs font-medium tracking-wide text-text-muted uppercase">
              {FACTOR_SIDE_LABELS[factor.side]}
            </p>
            <p className="font-semibold text-text">{factor.title}</p>
            <p className="text-sm text-text">{factor.explanation}</p>
            <p className="text-sm text-text">
              <span className="font-medium">Effet sur le prix : </span>
              {factor.priceEffect}
            </p>
            <a
              href={factor.referenceUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-auto inline-flex items-center gap-1 text-sm text-accent-text underline"
            >
              À suivre : {factor.referenceName}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
