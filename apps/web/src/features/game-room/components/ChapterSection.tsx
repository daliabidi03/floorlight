import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import type { GameChapterResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";

import { chapterProgressOf } from "../utils/level-state";
import { LevelCard } from "./LevelCard";

/** Où en est un chapitre, en mots : ce qui est réussi, ce qui est ouvert, ou pourquoi rien ne l'est. */
function availabilityText(
  passed: number,
  open: number,
  total: number,
  firstPosition: number,
): string {
  if (passed === total) {
    return "Chapitre terminé";
  }
  if (open === 0) {
    // La règle de market-engine : un niveau s'ouvre quand le précédent, dans l'ordre, est réussi
    return `Verrouillé : s'ouvre après le niveau ${String(firstPosition - 1)}`;
  }
  return `${String(open)} ${open > 1 ? "niveaux ouverts" : "niveau ouvert"} sur ${String(total)}`;
}

/**
 * Un chapitre de la Salle des jeux (EXT-239 § 5.6) : un grand groupe à part, avec son numéro, son
 * nom, sa description, ce qui est réussi et ouvert, puis ses niveaux en grille. Repliable (EXT-243,
 * A.2 n° 8) : seul le chapitre en cours est déplié à l'arrivée, les autres gardent leur en-tête.
 */
export function ChapterSection({
  chapter,
  isTester,
  nextToOpenCode,
  startingCode,
  onStart,
  isInitiallyOpen,
}: {
  chapter: GameChapterResponse;
  isTester: boolean;
  nextToOpenCode: string | null;
  startingCode: string | null;
  onStart: (code: string) => void;
  isInitiallyOpen: boolean;
}) {
  const [isOpen, setIsOpen] = useState(isInitiallyOpen);
  const levelsId = useId();
  const { passed, open, total } = chapterProgressOf(chapter.levels);
  const titleId = `chapitre-${String(chapter.number)}`;
  return (
    <section
      aria-labelledby={titleId}
      className={classNames(
        "flex flex-col gap-4 rounded-card border border-border bg-surface-2/40 p-4 sm:p-5",
        open === 0 && passed < total && "bg-surface-2/20",
      )}
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-card border border-border bg-surface-1 font-display text-xl text-text"
          >
            {chapter.number}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={titleId} className="text-lg font-semibold text-text">
              Chapitre {chapter.number} : {chapter.title}
            </h2>
            {/* Le résumé accompagne les niveaux : replié, l'en-tête reste court (EXT-243) */}
            {isOpen && <p className="max-w-prose text-sm text-text-muted">{chapter.summary}</p>}
            <p className="text-xs text-text-muted">
              {availabilityText(passed, open, total, chapter.levels[0]?.position ?? 1)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1 sm:w-40 sm:items-end">
          <div
            role="progressbar"
            aria-label={`Niveaux réussis du chapitre ${String(chapter.number)}`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={passed}
            aria-valuetext={`${String(passed)} sur ${String(total)}`}
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-1"
          >
            <div
              className="h-full rounded-full bg-gain"
              style={{ width: `${String(total === 0 ? 0 : (passed / total) * 100)}%` }}
            />
          </div>
          <p className="text-sm text-text">
            {passed} {passed > 1 ? "réussis" : "réussi"} sur {total}
          </p>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={levelsId}
            aria-label={`${isOpen ? "Replier" : "Voir"} les niveaux du chapitre ${String(chapter.number)}`}
            onClick={() => {
              setIsOpen(!isOpen);
            }}
            className="inline-flex min-h-8 items-center gap-1 rounded-field px-2 text-sm whitespace-nowrap font-medium text-accent-text hover:bg-surface-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {/* Un mot à l'écran, la phrase entière dans le nom du bouton (EXT-243, jury) */}
            {isOpen ? "Replier" : "Voir les niveaux"}
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={classNames(
                "transition-transform motion-reduce:transition-none",
                isOpen && "rotate-180",
              )}
            />
          </button>
        </div>
      </header>
      <ol id={levelsId} hidden={!isOpen} className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {chapter.levels.map((level) => (
          <LevelCard
            key={level.code}
            level={level}
            isTester={isTester}
            isNextToOpen={level.code === nextToOpenCode}
            isOnlyOpen={open === 1}
            onStart={() => {
              onStart(level.code);
            }}
            isStarting={startingCode === level.code}
            isBusy={startingCode !== null}
          />
        ))}
      </ol>
    </section>
  );
}
