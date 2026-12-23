import { Clock, GraduationCap } from "lucide-react";
import { Link } from "react-router";

import { BriefText } from "@/shared/ui/BriefText";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type { CourseProgressResponse, CourseResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { durationText, evaluationPath, exercisesText } from "../utils/academy-text";
import { lessonStateOf } from "../utils/lesson-state";
import { LEVEL_LABELS } from "../utils/next-step";
import { LessonStatusBadge } from "./LessonStatusBadge";

/**
 * Un parcours, dans son onglet (FOR-01, EXT-111, EXT-239 § 4.4) : ses leçons dans l'ordre,
 * chacune un lien, avec sa durée et son état tel que le serveur le donne ; l'évaluation finale
 * (FOR-08) vient après la dernière leçon, là où elle se passe.
 */
export function CourseCard({
  course,
  progress,
}: {
  course: CourseResponse;
  progress: CourseProgressResponse | null;
}) {
  const evaluation = progress?.evaluation ?? null;
  const level = LEVEL_LABELS[course.level];
  return (
    <div className="flex flex-col gap-4 pt-4 xl:[@media(max-height:800px)]:pt-2">
      <ol
        aria-label={`Leçons du parcours ${course.title}`}
        className="grid grid-cols-1 gap-1 xl:grid-cols-2 xl:gap-x-4"
      >
        {course.lessons.map((lesson, index) => (
          // Le titre est le lien ; il couvre toute la ligne (le reste la décrit)
          <li
            key={lesson.slug}
            className="relative grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-2 rounded-field px-2 py-2.5 focus-within:outline-2 focus-within:outline-accent hover:bg-surface-2"
          >
            <span aria-hidden="true" className="font-numeric text-sm text-text-muted">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <Link
                to={lessonPath(lesson.slug)}
                className="font-medium text-text outline-none after:absolute after:inset-0 hover:underline"
              >
                {lesson.title}
              </Link>
              <BriefText
                title={lesson.title}
                text={lesson.summary}
                className="max-w-prose text-sm text-text-muted"
              />
              {/* La catégorie, quand le serveur en donne une : la classe d'actifs d'une fiche */}
              {lesson.assetClass !== null && (
                <span className="mt-1 w-fit rounded-full border border-border px-2 py-0.5 text-xs text-text-muted">
                  Fiche, {ASSET_CLASS_LABELS[lesson.assetClass].plural.toLowerCase()}
                </span>
              )}
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-text-muted">
                <Clock size={14} aria-hidden="true" />
                {durationText(lesson.durationMinutes)}
              </span>
              {progress !== null && (
                <LessonStatusBadge
                  state={lessonStateOf(
                    progress.lessons.find((state) => state.lesson.slug === lesson.slug),
                  )}
                />
              )}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <GraduationCap
            size={20}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-accent-text"
          />
          <div className="flex flex-col gap-0.5">
            <p className="font-medium text-text">Évaluation finale du niveau {level}</p>
            {/* Disponible à tout moment : le serveur ne la conditionne à rien (FOR-08) */}
            <p className="text-sm text-text-muted">
              {evaluation === null
                ? "Disponible à tout moment, sur tout le parcours. Pas encore passée."
                : `Meilleur résultat : ${String(evaluation.bestScore)} sur ${String(evaluation.questionCount)}${evaluation.isPassed ? ", réussie" : ", pas encore réussie"}.`}
            </p>
            {progress !== null && progress.exerciseCount > 0 && (
              <p className="text-sm text-text-muted">
                Exercices pratiques du parcours :{" "}
                {exercisesText(progress.exercisesPassed, progress.exerciseCount)}
              </p>
            )}
          </div>
        </div>
        <ButtonLink
          to={evaluationPath(course.level)}
          variant="secondary"
          className="self-start whitespace-nowrap"
        >
          {evaluation === null ? "Passer l'évaluation" : "Repasser l'évaluation"}{" "}
          <span className="sr-only">du niveau {level}</span>
        </ButtonLink>
      </div>
    </div>
  );
}
