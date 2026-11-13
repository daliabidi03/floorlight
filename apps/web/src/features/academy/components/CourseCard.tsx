import { CheckCircle2, Circle, Clock, Eye } from "lucide-react";
import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type {
  CourseProgressResponse,
  CourseResponse,
  LessonProgressResponse,
} from "@/shared/lib/api/generated/core-api";
import { ArchivePicture } from "@/shared/ui/ArchivePicture";
import { lessonPath } from "@/shared/lib/academy-links";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";

import { durationText, evaluationPath, exercisesText } from "../utils/academy-text";
import { COURSE_IMAGES } from "../utils/lesson-reading";
import { LEVEL_LABELS, nextStepOf, remainingTimeText } from "../utils/next-step";
import { CourseProgressBar } from "./CourseProgressBar";

const COURSE_IMAGE_SIZE = 48;

function LessonStatus({ state }: { state: LessonProgressResponse | undefined }) {
  if (state?.isPassed === true) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gain-text">
        <CheckCircle2 size={14} aria-hidden="true" />
        Validée
      </span>
    );
  }
  if (state?.readAt !== null && state?.readAt !== undefined) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-text-muted">
        <Eye size={14} aria-hidden="true" />
        Lue
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-text-muted">
      <Circle size={14} aria-hidden="true" />À lire
    </span>
  );
}

interface CourseCardProps {
  course: CourseResponse;
  /** Ma progression dans ce parcours (FOR-07), si elle est connue. */
  progress: CourseProgressResponse | null;
}

/**
 * Un parcours (FOR-01, EXT-31) : son niveau, son résumé, sa durée, ma progression et la prochaine
 * leçon conseillée, ses leçons dans l'ordre (chacune un lien, avec son état : à lire, lue,
 * validée) et son évaluation finale (FOR-08).
 */
export function CourseCard({ course, progress }: CourseCardProps) {
  const totalMinutes = course.lessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0);
  const stateOf = (slug: string) => progress?.lessons.find((state) => state.lesson.slug === slug);
  const evaluation = progress?.evaluation ?? null;
  const next = nextStepOf(course, progress);
  return (
    <Card
      isContent
      title={course.title}
      description={`${course.summary} ${String(course.lessons.length)} leçons, ${durationText(totalMinutes)} en tout.`}
      actions={
        <ButtonLink to={evaluationPath(course.level)} variant="secondary">
          Évaluation finale
        </ButtonLink>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <ArchivePicture slug={COURSE_IMAGES[course.level]} size={COURSE_IMAGE_SIZE} />
        <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-text">
          Niveau {LEVEL_LABELS[course.level]}
        </span>
        {next.kind === "LESSON" ? (
          <span className="text-text-muted">
            Prochaine leçon conseillée :{" "}
            <Link
              to={lessonPath(next.lesson.slug)}
              className="relative z-10 font-medium text-accent-text underline-offset-4 hover:underline"
            >
              {next.lesson.title}
            </Link>{" "}
            · reste {remainingTimeText(next.remainingMinutes)}
          </span>
        ) : (
          <span className="text-text-muted">
            {next.kind === "EVALUATION"
              ? "Toutes les leçons sont validées : reste l'évaluation finale."
              : "Parcours validé."}
          </span>
        )}
      </div>
      {progress !== null && (
        <div className="mb-4 flex flex-col gap-1">
          <CourseProgressBar
            passed={progress.passedCount}
            total={progress.lessonCount}
            label={`Progression du parcours ${course.title}`}
          />
          {progress.exerciseCount > 0 && (
            <p className="text-sm text-text-muted">
              {exercisesText(progress.exercisesPassed, progress.exerciseCount)}
            </p>
          )}
          {evaluation !== null && (
            <p className="text-sm text-text-muted">
              Meilleure évaluation : {evaluation.bestScore} sur {evaluation.questionCount}
              {evaluation.isPassed ? ", parcours validé" : ""}
            </p>
          )}
        </div>
      )}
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
            <span className="flex flex-col items-end gap-1">
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-text-muted">
                <Clock size={14} aria-hidden="true" />
                {durationText(lesson.durationMinutes)}
              </span>
              {progress !== null && <LessonStatus state={stateOf(lesson.slug)} />}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
