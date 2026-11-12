import type { LessonSectionResponse } from "@/shared/lib/api/generated/core-api";

import { splitSection } from "../utils/lesson-reading";
import { LessonBlockView } from "./LessonBlockView";

/**
 * Une section de leçon, une étape du parcours (EXT-81) : l'essentiel d'abord ; le reste du texte se
 * déplie à la demande, rien n'est retiré.
 */
export function LessonSection({
  section,
  anchor,
  step,
  stepCount,
}: {
  section: LessonSectionResponse;
  anchor: string;
  step: number;
  stepCount: number;
}) {
  const { first, more } = splitSection(section.blocks);
  return (
    <section
      data-audit-content=""
      id={anchor}
      aria-labelledby={`${anchor}-titre`}
      className="flex scroll-mt-24 flex-col gap-3"
    >
      <p className="font-numeric text-xs text-text-muted">
        Étape {String(step)} sur {String(stepCount)}
      </p>
      <h2 id={`${anchor}-titre`} className="text-xl font-semibold text-text">
        {section.heading}
      </h2>
      {first.map((block, index) => (
        <LessonBlockView key={`${block.kind}-${String(index)}`} block={block} />
      ))}
      {more.length > 0 && (
        <details className="max-w-prose rounded-card border border-border p-3">
          <summary className="cursor-pointer text-sm font-medium text-text">
            Lire l&apos;explication complète
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            {more.map((block, index) => (
              <LessonBlockView key={`${block.kind}-plus-${String(index)}`} block={block} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
