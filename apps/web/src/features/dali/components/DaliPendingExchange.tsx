import { BookOpen, Search } from "lucide-react";

import type { DaliPending } from "../hooks/useDali";
import { passageTitle, sourceLabel } from "../utils/source-label";

/**
 * La question en cours (EXT-117) : posée, puis ce que Dali fait, au fur et à mesure — il cherche
 * dans les contenus du site, puis il lit ces passages (titre et source). La réponse vérifiée
 * remplace cette ligne dès qu'elle arrive.
 */
export function DaliPendingExchange({ pending }: { pending: DaliPending }) {
  return (
    <li aria-busy="true" className="flex flex-col gap-2">
      <p className="self-end rounded-card bg-surface-2 px-3 py-2 text-sm text-text">
        {pending.question}
      </p>
      {pending.readings.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-text-muted">
          <Search size={16} aria-hidden="true" className="shrink-0 motion-safe:animate-pulse" />
          Je cherche dans les contenus du site…
        </p>
      ) : (
        <div className="flex flex-col gap-1.5 text-sm text-text-muted">
          <p className="flex items-center gap-2">
            <BookOpen size={16} aria-hidden="true" className="shrink-0 motion-safe:animate-pulse" />
            Je lis, puis je vérifie ma réponse :
          </p>
          <ul aria-label="Ce que lit Dali" className="flex flex-col gap-1 pl-6">
            {pending.readings.map((reading) => (
              <li key={`${reading.source}-${reading.title}`} className="truncate">
                <span className="text-text">{passageTitle(reading.title)}</span>{" "}
                <span className="text-xs">({sourceLabel(reading.source)})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
