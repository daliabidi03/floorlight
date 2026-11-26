import { ArrowRight, BookOpen, Clock, ListOrdered } from "lucide-react";

import type { CourseProgressResponse, CourseResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { archiveImageUrl } from "@/shared/lib/archive-images";
import { classNames } from "@/shared/lib/class-names";
import { buttonClassNames } from "@/shared/ui/button-styles";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { BriefText } from "@/shared/ui/BriefText";

import { type CourseLevelCode, durationText, exercisesText } from "../utils/academy-text";
import { COURSE_IMAGES } from "../utils/lesson-reading";
import { lessonStateCount, lessonStateOf } from "../utils/lesson-state";
import { LEVEL_LABELS, nextStepOf } from "../utils/next-step";
import { CourseProgressBar } from "./CourseProgressBar";

/** La vignette d'archive : le fichier de 192 px, montré à 56 px. */
const THUMBNAIL_SIZE = 192;

/**
 * Un parcours en un coup d'œil (FOR-01, FOR-07, EXT-239 § 4.5) : niveau, leçons, durée, ma
 * progression, mes exercices et la prochaine leçon. Commencé, « Continuer » mène à sa prochaine
 * leçon ; pas encore commencé, « Découvrir le parcours » ouvre ses leçons, dans l'onglet plus bas.
 * Côte à côte quand la place le permet, leurs rangées s'alignent (grille partagée) ; empilés
 * sinon.
 */
function LevelCard({
  course,
  progress,
  isSelected,
  onShowLessons,
}: {
  course: CourseResponse;
  progress: CourseProgressResponse | null;
  isSelected: boolean;
  onShowLessons: () => void;
}) {
  const totalMinutes = course.lessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0);
  const next = nextStepOf(course, progress);
  const level = LEVEL_LABELS[course.level];
  const readOnly = progress?.lessons.filter((state) => lessonStateOf(state) === "READ").length ?? 0;
  const hasStarted = (progress?.readCount ?? 0) > 0 || (progress?.passedCount ?? 0) > 0;
  const lessonsButton = (isMain: boolean) => (
    <button
      type="button"
      onClick={onShowLessons}
      aria-controls="lecons-des-parcours"
      className={
        isMain
          ? buttonClassNames("secondary", "md", "whitespace-nowrap")
          : "min-h-9 text-sm whitespace-nowrap text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      }
    >
      {isMain && <ListOrdered size={16} aria-hidden="true" />}
      {isMain ? "Découvrir le parcours" : `Voir les ${String(course.lessons.length)} leçons`}{" "}
      <span className="sr-only">{isMain ? level : `du parcours ${level}`}</span>
    </button>
  );
  return (
    <li
      className={classNames(
        "flex flex-col gap-4 rounded-card border bg-surface-1 p-5 @min-[46rem]:row-span-4 @min-[46rem]:grid @min-[46rem]:grid-rows-subgrid",
        isSelected ? "border-accent/60" : "border-border",
      )}
    >
      <div className="flex items-center gap-3">
        {/* Une vignette d'archive, à sa taille de vignette (EXT-239 § 0.4) : décorative */}
        <img
          src={archiveImageUrl(COURSE_IMAGES[course.level], THUMBNAIL_SIZE)}
          alt=""
          width={THUMBNAIL_SIZE}
          height={THUMBNAIL_SIZE}
          loading="lazy"
          decoding="async"
          className="archive-image size-14 shrink-0 rounded-field object-cover"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-base font-semibold text-text">
            <span className="sr-only">Niveau</span> {level}
          </h3>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
            <span className="inline-flex items-center gap-1">
              <BookOpen size={14} aria-hidden="true" />
              {String(course.lessons.length)} leçons
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={14} aria-hidden="true" />
              {durationText(totalMinutes)}
            </span>
          </p>
        </div>
      </div>
      <p data-audit-content="" className="text-sm text-text">
        <BriefText title={course.title} text={course.summary} />
      </p>
      <div className="flex flex-col gap-1">
        {progress !== null && (
          <>
            <CourseProgressBar
              passed={progress.passedCount}
              total={progress.lessonCount}
              label={`Progression du parcours ${course.title}`}
            />
            {/* Les leçons lues sans quiz réussi : ce qui justifie « Continuer » à 0 validée */}
            {readOnly > 0 && (
              <p className="text-sm text-text-muted">{lessonStateCount("READ", readOnly)}</p>
            )}
            <p className="text-sm text-text-muted">
              {progress.exerciseCount > 0
                ? exercisesText(progress.exercisesPassed, progress.exerciseCount)
                : "Pas d'exercice pratique dans ce parcours"}
            </p>
            {progress.evaluation !== null && (
              <p className="text-sm text-text-muted">
                Meilleure évaluation : {progress.evaluation.bestScore} sur{" "}
                {progress.evaluation.questionCount}
                {progress.evaluation.isPassed ? ", parcours validé" : ""}
              </p>
            )}
          </>
        )}
      </div>
      <div className="flex flex-col items-start gap-3 @min-[46rem]:self-end">
        <p className="text-sm text-text-muted">
          {next.kind === "LESSON" ? (
            <>
              Prochaine leçon : <span className="text-text">{next.lesson.title}</span>
            </>
          ) : next.kind === "EVALUATION" ? (
            "Toutes les leçons sont validées : reste l'évaluation finale."
          ) : (
            "Parcours validé."
          )}
        </p>
        {hasStarted && next.kind === "LESSON" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* Secondaire : la seule action principale de la page est « Reprendre » (docs/02 §11) */}
            <ButtonLink
              to={lessonPath(next.lesson.slug)}
              variant="secondary"
              icon={<ArrowRight size={16} aria-hidden="true" />}
              className="whitespace-nowrap"
            >
              Continuer <span className="sr-only">le parcours {level}</span>
            </ButtonLink>
            {lessonsButton(false)}
          </div>
        ) : (
          lessonsButton(true)
        )}
      </div>
    </li>
  );
}

/**
 * Les trois parcours : côte à côte dès que leur zone fait 46 rem (736 px), sinon l'un sous
 * l'autre (une requête de conteneur : c'est la place réelle qui compte, pas l'écran).
 */
export function LevelOverview({
  courses,
  progressOf,
  selectedLevel,
  onShowLessons,
}: {
  courses: CourseResponse[];
  progressOf: (level: CourseLevelCode) => CourseProgressResponse | null;
  selectedLevel: CourseLevelCode;
  onShowLessons: (level: CourseLevelCode) => void;
}) {
  return (
    <div className="@container">
      <ul
        aria-label="Les parcours, par niveau"
        className="grid grid-cols-1 gap-4 @min-[46rem]:grid-cols-3 @min-[46rem]:grid-rows-[auto_auto_auto_1fr]"
      >
        {courses.map((course) => (
          <LevelCard
            key={course.level}
            course={course}
            progress={progressOf(course.level)}
            isSelected={course.level === selectedLevel}
            onShowLessons={() => {
              onShowLessons(course.level);
            }}
          />
        ))}
      </ul>
    </div>
  );
}
