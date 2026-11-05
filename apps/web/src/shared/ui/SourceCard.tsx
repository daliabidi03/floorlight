import { ExternalLink } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type { Provenance } from "@/shared/lib/provenance";

import { DataBadge } from "./DataBadge";

/**
 * Le contenu de la fiche d'un chiffre : sa nature, la phrase qui dit comment il est calculé, puis
 * chaque source avec ses dates et son lien officiel. Le lien dit « source », jamais l'adresse.
 */
export function SourceCard({ provenance }: { provenance: Provenance }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { kind, method, sources } = provenance;
  return (
    <div className="flex flex-col gap-3">
      {kind !== undefined && (
        <div>
          <DataBadge kind={kind} />
        </div>
      )}
      {method !== undefined && <p className="text-text-muted">{method}</p>}
      {sources.length > 0 && (
        <ul className="flex max-h-56 flex-col gap-3 overflow-y-auto">
          {sources.map((source) => (
            <li key={`${source.name}-${source.url ?? ""}`} className="flex flex-col gap-0.5">
              <p className="font-medium text-text">{source.name}</p>
              {source.dataNote !== null && (
                <p className="text-xs text-text-muted">{source.dataNote}</p>
              )}
              {source.retrievedAt !== null && (
                <p className="text-xs text-text-muted">
                  {source.retrievedLabel ?? "Récupérée le"}{" "}
                  {formatDateTime(source.retrievedAt, timezone)}
                </p>
              )}
              {source.url !== null && (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Source : ${source.name} (nouvel onglet)`}
                  className="inline-flex min-h-6 w-fit items-center gap-1 text-xs font-medium text-accent-text underline decoration-dotted underline-offset-4"
                >
                  source
                  <ExternalLink aria-hidden="true" className="size-3" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
