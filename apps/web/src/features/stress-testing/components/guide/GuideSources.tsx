import { ArrowUpRight } from "lucide-react";

import type { SourceResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatDate } from "@/shared/i18n/format";

/**
 * Les sources des données, chacune vers son site officiel (EXT-69) : ce qu'on en prend, ce qu'on
 * en calcule, sa licence et sa date de récupération (EXT-137).
 */
export function GuideSources({ sources }: { sources: SourceResponse[] }) {
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
      {sources.map((source) => (
        <li key={source.url} className="flex flex-col gap-1 border-t border-border pt-3">
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1 font-medium text-accent-text underline-offset-4 hover:underline"
          >
            {source.name}
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
            <span className="sr-only"> (nouvel onglet)</span>
          </a>
          <p className="text-sm text-text-muted">
            {(source.taken ?? "") === "" ? source.note : source.taken}
          </p>
          {(source.computed ?? "") !== "" && (
            <p className="text-sm text-text-muted">
              <span className="text-text">Calculé ici : </span>
              {source.computed}
            </p>
          )}
          {((source.licence ?? "") !== "" || (source.retrievedOn ?? "") !== "") && (
            <p className="text-xs text-text-muted">
              {source.licence}
              {source.retrievedOn !== undefined &&
                source.retrievedOn !== "" &&
                ` · récupéré le ${formatDate(source.retrievedOn)}`}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
