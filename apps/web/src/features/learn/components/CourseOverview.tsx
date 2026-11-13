import type { CourseResponse } from "@/shared/lib/api/generated/core-api";
import { formatPlainNumber } from "@/shared/i18n/format";
import { CardHint } from "@/shared/ui/CardHint";

/** Les premières leçons montrées ; les autres sont comptées. */
const SHOWN_LESSONS = 3;

/** Un parcours de l'Académie pour un visiteur : ses leçons et sa durée ; son but derrière ⓘ (EXT-87). */
export function CourseOverview({ course, rank }: { course: CourseResponse; rank: number }) {
  const minutes = course.lessons.reduce((total, lesson) => total + lesson.durationMinutes, 0);
  const others = course.lessons.length - SHOWN_LESSONS;
  const headingId = `parcours-${course.level.toLowerCase()}`;
  return (
    <article
      aria-labelledby={headingId}
      // La même hauteur que son squelette (LearnPage) : rien ne bouge quand les parcours arrivent
      className="flex min-h-[23rem] flex-col gap-4 rounded-card surface-glass border p-6"
    >
      <p className="text-sm text-accent-text">Parcours {rank}</p>
      {/* La bulle à côté du titre, hors du titre : le nom de la section reste le titre seul */}
      <div className="flex items-center gap-1">
        <h3 id={headingId} className="text-xl">
          {course.title}
        </h3>
        <CardHint title={course.title} text={course.summary} />
      </div>
      <p className="text-sm text-text-muted">
        {/* Les chiffres dans la police de la phrase : la chasse fixe reste aux colonnes de chiffres */}
        <span className="text-text">{formatPlainNumber(course.lessons.length)}</span> leçons ·{" "}
        <span className="text-text">{formatPlainNumber(minutes)}</span> min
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
