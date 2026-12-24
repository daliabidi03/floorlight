import { ArrowRight } from "lucide-react";

import type { CourseProgressResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { durationText, evaluationPath } from "../utils/academy-text";
import { LEVEL_LABELS, type RecommendedStep, remainingTimeText } from "../utils/next-step";
import { LessonRibbon } from "./LessonRibbon";

/**
 * Reprendre mon apprentissage (EXT-31, EXT-239 § 4.3) : à gauche, où j'en suis (niveau, leçon,
 * le marque-page du parcours), la seule action principale de la page, puis ce qui reste. Un premier visiteur y lit par où commencer.
 */
export function NextStepCard({
  recommended,
  progress,
}: {
  recommended: RecommendedStep;
  progress: CourseProgressResponse | null;
}) {
  const { course, step, isFirstVisit } = recommended;
  const level = LEVEL_LABELS[course.level];
  const heading = isFirstVisit ? "Nouveau ici ? Commencez par le début" : "Votre prochaine étape";
  const lesson = step.kind === "LESSON" ? step.lesson : null;
  return (
    <section
      aria-labelledby="next-step-title"
      className="hero-panel overflow-hidden rounded-card border"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6 xl:[@media(max-height:800px)]:gap-2.5 xl:[@media(max-height:800px)]:p-4">
        <div className="flex flex-col gap-1">
          <h2 id="next-step-title" className="text-lg font-semibold text-text">
            {heading}
          </h2>
          {step.kind === "LESSON" ? (
            <p className="text-sm text-text-muted">
              Parcours {level} · leçon {step.position} sur {course.lessons.length} ·{" "}
              {durationText(step.lesson.durationMinutes)}
            </p>
          ) : (
            <p className="text-sm text-text-muted">Parcours {level}</p>
          )}
        </div>
        {step.kind === "LESSON" ? (
          <p className="font-display text-3xl leading-tight font-semibold text-balance text-text">
            {step.lesson.title}
          </p>
        ) : (
          <p className="text-text">
            Toutes les leçons du parcours {level} sont validées : passez son évaluation finale.
          </p>
        )}
        <LessonRibbon course={course} progress={progress} currentSlug={lesson?.slug ?? null} />
        <ButtonLink
          to={step.kind === "LESSON" ? lessonPath(step.lesson.slug) : evaluationPath(course.level)}
          icon={<ArrowRight size={16} aria-hidden="true" />}
          className="self-start"
        >
          {step.kind === "LESSON"
            ? isFirstVisit
              ? "Commencer la première leçon"
              : "Reprendre mon apprentissage"
            : "Passer l'évaluation"}
        </ButtonLink>
        {step.kind === "LESSON" && (
          <p className="text-sm text-text-muted">
            {isFirstVisit
              ? `${String(course.lessons.length)} leçons courtes, ${remainingTimeText(step.remainingMinutes)} en tout.`
              : `Encore ${String(step.remainingLessons)} ${step.remainingLessons > 1 ? "leçons" : "leçon"} à valider, ${remainingTimeText(step.remainingMinutes)} de lecture.`}
          </p>
        )}
      </div>
    </section>
  );
}
