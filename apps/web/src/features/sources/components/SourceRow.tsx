import { ExternalLink } from "lucide-react";

import type { PublicSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

/** Libellé d'une colonne : visible sur un petit écran, lu partout par les lecteurs d'écran. */
function CellLabel({ children }: { children: string }) {
  return <span className="text-xs text-text-muted lg:sr-only">{children}</span>;
}

/**
 * Une source (ADR-029 D4) : son nom, lien vers le site d'origine dans un nouvel onglet, sa licence
 * et sa dernière récupération ; ce qu'elle fournit ; sa fréquence et son retard.
 */
export function SourceRow({ source }: { source: PublicSourceResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <li className="grid grid-cols-1 gap-3 border-b border-border py-4 last:border-0 lg:grid-cols-12 lg:gap-6">
      <div className="flex flex-col gap-1 lg:col-span-4">
        {source.url === null ? (
          <span className="font-medium text-text">{source.name}</span>
        ) : (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1 font-medium text-text underline-offset-4 hover:text-accent-text hover:underline"
          >
            {source.name}
            <ExternalLink size={14} aria-hidden="true" className="mt-1 shrink-0" />
            <span className="sr-only"> (nouvel onglet)</span>
          </a>
        )}
        <span className="text-sm text-text-muted">{source.licence}</span>
        {source.retrievedAt !== null && (
          <span className="text-xs text-text-muted">
            Relevée le {formatDateTime(source.retrievedAt, timezone)}
          </span>
        )}
      </div>
      <p className="flex flex-col gap-0.5 text-sm text-text lg:col-span-4">
        <CellLabel>Ce qu'elle fournit</CellLabel>
        {source.provides}
      </p>
      <p className="flex flex-col gap-0.5 text-sm text-text lg:col-span-4">
        <CellLabel>Fréquence et retard</CellLabel>
        {source.cadence}
      </p>
    </li>
  );
}
