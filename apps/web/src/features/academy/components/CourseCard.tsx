import { Clock } from "lucide-react";
import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type { CourseResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { Card } from "@/shared/ui/Card";

import { durationText } from "../utils/academy-text";

/** Un parcours (FOR-01) : son résumé et ses leçons dans l'ordre, chacune un lien. */
export function CourseCard({ course }: { course: CourseResponse }) {
  const totalMinutes = course.lessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0);
  return (
    <Card
      title={course.title}
      description={`${course.summary} ${String(course.lessons.length)} leçons, ${durationText(totalMinutes)} en tout.`}
    >
      <ol
        aria-label={`Leçons du parcours ${course.title}`}
        className="grid grid-cols-1 gap-x-6 gap-y-1 lg:grid-cols-2"
      >
        {course.lessons.map((lesson, index) => (
          // Le titre est le lien ; il couvre toute la ligne (le reste la décrit)
          <li
            key={lesson.slug}
            className="relative grid grid-cols-[2rem_1fr_auto] items-start gap-3 rounded-field px-2 py-2 focus-within:outline-2 focus-within:outline-accent hover:bg-surface-2"
          >
            <span aria-hidden="true" className="font-numeric text-sm text-text-muted">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="flex flex-col gap-0.5">
              <Link
                to={lessonPath(lesson.slug)}
                className="font-medium text-text outline-none after:absolute after:inset-0 hover:underline"
              >
                {lesson.title}
              </Link>
              <span className="text-sm text-text-muted">{lesson.summary}</span>
              {lesson.assetClass !== null && (
                <span className="text-xs font-medium text-accent-text">
                  Fiche · {ASSET_CLASS_LABELS[lesson.assetClass].plural}
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-text-muted">
              <Clock size={14} aria-hidden="true" />
              {durationText(lesson.durationMinutes)}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
