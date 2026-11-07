import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import type { PositionDebriefResponse } from "@/shared/lib/api/generated/core-api";
import { Notice } from "@/shared/ui/Notice";

import { debriefLessons, debriefStory } from "../utils/debrief";

/** « Comprendre » : ce qui s'est passé sur une position fermée (EXT-03). */
export function PositionDebriefButton({ position }: { position: PositionDebriefResponse }) {
  const lessons = debriefLessons(position);
  return (
    <Modal
      title={`Débriefing de ${position.symbol}`}
      description="Calculé à partir de vos exécutions. Argent virtuel, aucun conseil en investissement."
      trigger={
        <Button variant="ghost" size="sm" aria-label={`Comprendre la position ${position.symbol}`}>
          Comprendre
        </Button>
      }
    >
      <div className="mt-4 flex flex-col gap-3 text-sm text-text">
        {debriefStory(position).map((sentence) => (
          <p key={sentence}>{sentence}</p>
        ))}
        {lessons.length > 0 && (
          <Notice tone="warning" title="À retenir">
            <ul className="flex flex-col gap-1">
              {lessons.map((lesson) => (
                <li key={lesson}>{lesson}</li>
              ))}
            </ul>
          </Notice>
        )}
      </div>
    </Modal>
  );
}
