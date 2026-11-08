import { ArrowRight, Compass } from "lucide-react";

import { lessonPath } from "@/shared/lib/academy-links";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { durationText, evaluationPath } from "../utils/academy-text";
import { LEVEL_LABELS, type RecommendedStep, remainingTimeText } from "../utils/next-step";

/**
 * Par où continuer (EXT-31) : la leçon que l'Académie conseille maintenant, d'après la progression
 * réelle. Un premier visiteur y lit par où commencer et combien de temps prend le premier parcours.
 */
export function NextStepCard({ recommended }: { recommended: RecommendedStep }) {
  const { course, step, isFirstVisit } = recommended;
  const level = LEVEL_LABELS[course.level];
  const heading = isFirstVisit ? "Nouveau ici ? Commencez par le début" : "Votre prochaine étape";
  return (
    <section
      aria-labelledby="next-step-title"
      className="flex flex-col gap-4 rounded-card border border-accent bg-surface-2 p-6 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex items-start gap-4">
        <Compass size={28} aria-hidden="true" className="mt-1 shrink-0 text-accent-text" />
        <div className="flex flex-col gap-1">
          <h2 id="next-step-title" className="text-lg">
            {heading}
          </h2>
          {step.kind === "LESSON" ? (
            <>
              <p className="text-text">
                Parcours {level}, leçon {step.position} sur {course.lessons.length} :{" "}
                <span className="font-medium">{step.lesson.title}</span> (
                {durationText(step.lesson.durationMinutes)}).
              </p>
              <p className="text-sm text-text-muted">
                {isFirstVisit
                  ? `Le parcours ${level} compte ${String(course.lessons.length)} leçons courtes, ${remainingTimeText(step.remainingMinutes)} en tout : chacune se termine par un quiz, puis un essai dans le simulateur.`
                  : `Il vous reste ${String(step.remainingLessons)} ${step.remainingLessons > 1 ? "leçons" : "leçon"} dans ce parcours, ${remainingTimeText(step.remainingMinutes)} de lecture.`}
              </p>
            </>
          ) : (
            <p className="text-text">
              Toutes les leçons du parcours {level} sont validées : passez son évaluation finale.
            </p>
          )}
        </div>
      </div>
      <ButtonLink
        to={step.kind === "LESSON" ? lessonPath(step.lesson.slug) : evaluationPath(course.level)}
        icon={<ArrowRight size={16} aria-hidden="true" />}
        className="self-start whitespace-nowrap lg:self-center"
      >
        {step.kind === "LESSON"
          ? isFirstVisit
            ? "Commencer la première leçon"
            : "Reprendre"
          : "Passer l'évaluation"}
      </ButtonLink>
    </section>
  );
}
