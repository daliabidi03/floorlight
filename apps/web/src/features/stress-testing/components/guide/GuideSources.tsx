import { ArrowUpRight } from "lucide-react";

import type { SourceResponse } from "@/shared/lib/api/generated/risk-lab";

/** Les sources des données, chacune vers son site officiel, avec ce qu'elle apporte (EXT-69). */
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
          <p className="text-sm text-text-muted">{source.note}</p>
        </li>
      ))}
    </ul>
  );
}
