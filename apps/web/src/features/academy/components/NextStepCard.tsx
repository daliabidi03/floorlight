import { ArrowRight, BookOpen, Clock } from "lucide-react";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type { CourseProgressResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { BriefText } from "@/shared/ui/BriefText";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { durationText, evaluationPath } from "../utils/academy-text";
import { LEVEL_LABELS, type RecommendedStep, remainingTimeText } from "../utils/next-step";
import { LessonRibbon } from "./LessonRibbon";

/**
 * Reprendre mon apprentissage (EXT-31, EXT-239 § 4.3) : à gauche, où j'en suis (niveau, leçon,
 * le marque-page du parcours), la seule action principale de la page, puis ce qui reste ; à
 * droite, l'aperçu de la leçon à reprendre. Un premier visiteur y lit par où commencer.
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
      className="grid grid-cols-1 overflow-hidden rounded-card border border-accent/60 bg-surface-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:[@media(max-height:740px)]:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6 xl:[@media(max-height:740px)]:gap-2.5 xl:[@media(max-height:740px)]:p-4">
        <div className="flex flex-col gap-1">
          <h2 id="next-step-title" className="text-lg font-semibold text-text">
            {heading}
          </h2>
          {step.kind === "LESSON" ? (
            <p className="text-sm text-text-muted">
              Parcours {level}, leçon {step.position} sur {course.lessons.length}
            </p>
          ) : (
            <p className="text-sm text-text-muted">Parcours {level}</p>
          )}
        </div>
        {step.kind === "LESSON" ? (
          <p className="font-display text-2xl leading-tight text-balance text-text">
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
              : `Il vous reste ${String(step.remainingLessons)} ${step.remainingLessons > 1 ? "leçons" : "leçon"} à valider dans ce parcours (${remainingTimeText(step.remainingMinutes)} de lecture) : une leçon se valide en réussissant son quiz.`}
          </p>
        )}
      </div>
      {lesson !== null && (
        // L'aperçu de la leçon : ce qu'on va lire, sans le redire à gauche
        <aside
          aria-label="Aperçu de la leçon"
          className="flex flex-col gap-3 border-t border-border bg-surface-2/60 p-6 lg:border-t-0 lg:border-l xl:[@media(max-height:740px)]:p-4"
        >
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
            <span className="inline-flex items-center gap-1">
              <BookOpen size={14} aria-hidden="true" />
              {lesson.assetClass === null
                ? `Leçon ${String(step.kind === "LESSON" ? step.position : 0)}`
                : `Fiche · ${ASSET_CLASS_LABELS[lesson.assetClass].plural}`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={14} aria-hidden="true" />
              {durationText(lesson.durationMinutes)}
            </span>
          </p>
          <p data-audit-content="" className="text-text">
            <BriefText title={lesson.title} text={lesson.summary} />
          </p>
          {/* Les gestes de chaque leçon sont dans « Comment apprendre ici », juste dessous (EXT-242) */}
        </aside>
      )}
    </section>
  );
}
