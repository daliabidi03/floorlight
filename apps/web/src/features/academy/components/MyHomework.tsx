import { CircleCheck } from "lucide-react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { HomeworkResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ErrorState } from "@/shared/ui/ErrorState";

import { useHomework } from "../hooks/useHomework";
import { gradeText } from "../utils/homework-text";

function HomeworkItem({ homework, timezone }: { homework: HomeworkResponse; timezone: string }) {
  return (
    <li className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium text-text">{homework.title}</h3>
        <span className="text-sm text-text">
          Ma note : <strong className="font-numeric">{gradeText(homework.myGrade)}</strong>
        </span>
      </div>
      <p className="text-sm text-text-muted">
        À rendre avant le {formatDateTime(homework.dueAt, timezone)}
      </p>
      {homework.instructions !== "" && <p className="text-sm text-text">{homework.instructions}</p>}
      <ul className="flex flex-col gap-1 text-sm">
        {homework.lessons.map((lesson) => (
          <li key={lesson.slug} className="flex flex-wrap items-center gap-2">
            <Link
              to={`/academy/lessons/${lesson.slug}`}
              className="text-accent-text underline underline-offset-4"
            >
              {lesson.title}
            </Link>
            {lesson.bestScore === null ? (
              <span className="text-text-muted">quiz à passer</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-text-muted">
                {lesson.isPassed && <CircleCheck size={14} aria-hidden="true" />}
                {String(lesson.bestScore)} sur {String(lesson.questionCount)}
                {lesson.isPassed ? ", réussi" : ", à refaire"}
              </span>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * « Mes devoirs » (EXT-244) : ce que le formateur a donné, la date et ma note, qui se fait seule avec
 * mes quiz. Sans devoir, rien : l'Académie garde sa place.
 */
export function MyHomework() {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { homework, error, retry } = useHomework();
  if (error !== null) {
    return (
      <ErrorState title="Devoirs indisponibles" message={toProblem(error).detail} onRetry={retry} />
    );
  }
  if (homework === null || homework.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="mes-devoirs" className="flex flex-col gap-3">
      <h2 id="mes-devoirs" className="text-lg font-semibold text-text">
        Mes devoirs
      </h2>
      <ul className="flex flex-col gap-3">
        {homework.map((item) => (
          <HomeworkItem key={item.id} homework={item} timezone={timezone} />
        ))}
      </ul>
    </section>
  );
}
