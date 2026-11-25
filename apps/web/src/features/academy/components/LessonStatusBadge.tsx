import { CheckCircle2, Circle, Eye, RotateCcw } from "lucide-react";

import { classNames } from "@/shared/lib/class-names";

import { LESSON_STATE_LABELS, type LessonState } from "../utils/lesson-state";

const ICONS = { PASSED: CheckCircle2, ATTEMPTED: RotateCcw, READ: Eye, UNREAD: Circle };

/** L'état d'une leçon : une icône et un mot, jamais la couleur seule (WCAG 1.4.1). */
export function LessonStatusBadge({ state }: { state: LessonState }) {
  const Icon = ICONS[state];
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap",
        state === "PASSED" ? "text-gain-text" : "text-text-muted",
      )}
    >
      <Icon size={14} aria-hidden="true" />
      {LESSON_STATE_LABELS[state]}
    </span>
  );
}
