import type { CourseProgressResponse, CourseResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

import {
  LESSON_STATE_LABELS,
  type LessonState,
  lessonStateCount,
  lessonStateOf,
} from "../utils/lesson-state";

/** La forme de chaque état : plein, contour marqué, contour léger ; jamais la couleur seule. */
const NOTCH_CLASSES: Record<LessonState, string> = {
  PASSED: "bg-gain border-gain",
  ATTEMPTED: "border-2 border-warning bg-transparent",
  READ: "border-2 border-accent bg-accent/25",
  UNREAD: "border border-border bg-surface-2",
};

/** L'ordre de la légende : ce qui est fait d'abord. */
const LEGEND_ORDER: LessonState[] = ["PASSED", "ATTEMPTED", "READ", "UNREAD"];

/**
 * Le marque-page d'un parcours (EXT-239 § 4.3) : une encoche par leçon, dans l'ordre, l'état de
 * chacune tel que le serveur le donne et la leçon à reprendre surélevée. Une légende en mots
 * dit les mêmes chiffres ; chaque encoche se lit au lecteur d'écran.
 */
export function LessonRibbon({
  course,
  progress,
  currentSlug,
}: {
  course: CourseResponse;
  progress: CourseProgressResponse | null;
  currentSlug: string | null;
}) {
  const states = course.lessons.map((lesson) => ({
    lesson,
    state: lessonStateOf(progress?.lessons.find((item) => item.lesson.slug === lesson.slug)),
  }));
  const counts = LEGEND_ORDER.map((state) => ({
    state,
    count: states.filter((item) => item.state === state).length,
  })).filter((item) => item.count > 0);
  return (
    <div className="flex flex-col gap-2">
      <ol aria-label={`Marque-page du parcours ${course.title}`} className="flex items-end gap-1.5">
        {states.map(({ lesson, state }, index) => {
          const isCurrent = lesson.slug === currentSlug;
          return (
            <li key={lesson.slug} className="min-w-0 flex-1">
              <span
                aria-hidden="true"
                className={classNames(
                  "block rounded-full",
                  isCurrent
                    ? "h-4 ring-2 ring-accent ring-offset-2 ring-offset-surface-1"
                    : "h-2.5",
                  NOTCH_CLASSES[state],
                )}
              />
              <span className="sr-only">
                Leçon {index + 1}, {lesson.title} : {LESSON_STATE_LABELS[state].toLowerCase()}
                {isCurrent ? ", vous êtes ici" : ""}
              </span>
            </li>
          );
        })}
      </ol>
      {/* La légende : chaque forme d'encoche et son nombre, en mots (le lecteur d'écran a déjà
          l'état de chaque leçon) */}
      <p
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted"
        aria-hidden="true"
      >
        {counts.map(({ state, count }) => (
          <span key={state} className="inline-flex items-center gap-1.5">
            <span className={classNames("block h-2 w-4 rounded-full", NOTCH_CLASSES[state])} />
            {lessonStateCount(state, count)}
          </span>
        ))}
        {currentSlug !== null && (
          <span className="inline-flex items-center gap-1.5">
            <span className="block h-2 w-4 rounded-full border border-accent ring-2 ring-accent/60" />
            vous êtes ici
          </span>
        )}
      </p>
    </div>
  );
}
