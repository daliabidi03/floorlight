import type { CourseResponse } from "@/shared/lib/api/generated/core-api";
import { formatPlainNumber } from "@/shared/i18n/format";

/** Les premières leçons montrées ; les autres sont comptées. */
const SHOWN_LESSONS = 4;

/** Un parcours de l'Académie pour un visiteur : son but, ses leçons, sa durée totale. */
export function CourseOverview({ course, rank }: { course: CourseResponse; rank: number }) {
  const minutes = course.lessons.reduce((total, lesson) => total + lesson.durationMinutes, 0);
  const others = course.lessons.length - SHOWN_LESSONS;
  const headingId = `parcours-${course.level.toLowerCase()}`;
  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-6"
    >
      <p className="font-numeric text-sm text-accent-text">Parcours {rank}</p>
      <h3 id={headingId} className="text-xl">
        {course.title}
      </h3>
      <p className="text-text-muted">{course.summary}</p>
      <p className="text-sm text-text-muted">
        <span className="font-numeric text-text">{formatPlainNumber(course.lessons.length)}</span>{" "}
        leçons, environ <span className="font-numeric text-text">{formatPlainNumber(minutes)}</span>{" "}
        minutes
      </p>
      <ol className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
        {course.lessons.slice(0, SHOWN_LESSONS).map((lesson) => (
          <li key={lesson.slug} className="flex items-baseline justify-between gap-3">
            <span className="text-text">{lesson.title}</span>
            <span className="shrink-0 font-numeric text-xs text-text-muted">
              {lesson.durationMinutes} min
            </span>
          </li>
        ))}
        {others > 0 && (
          <li className="text-text-muted">
            et {formatPlainNumber(others)} autre{others > 1 ? "s" : ""}
          </li>
        )}
      </ol>
    </article>
  );
}
