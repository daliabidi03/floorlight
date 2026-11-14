import { CheckCircle2, Circle } from "lucide-react";
import { Link } from "react-router";

import { formatPlainNumber } from "@/shared/i18n/format";
import type { CourseProgressResponse, CourseResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { Button } from "@/shared/ui/Button";
import { type KeyFigure, KeyFigures } from "@/shared/ui/KeyFigures";

/** Les trois chiffres d'avant l'évaluation, tous venus de l'API (ma progression dans le parcours). */
function figuresOf(progress: CourseProgressResponse | null): KeyFigure[] {
  if (progress === null) {
    return [];
  }
  const best = progress.evaluation;
  return [
    {
      label: "Mon meilleur score",
      // Une évaluation jamais passée n'a pas de score : un tiret, et la raison à côté
      value: best === null ? "—" : formatPlainNumber(best.bestScore),
      of: best === null ? "pas encore passée" : `sur ${formatPlainNumber(best.questionCount)}`,
    },
    {
      label: "Leçons validées",
      value: formatPlainNumber(progress.passedCount),
      of: `sur ${formatPlainNumber(progress.lessonCount)}`,
    },
    {
      label: "Exercices réussis",
      value: formatPlainNumber(progress.exercisesPassed),
      of: `sur ${formatPlainNumber(progress.exerciseCount)}`,
    },
  ];
}

/**
 * Avant l'évaluation finale (EXT-113) : où j'en suis en trois chiffres, puis les leçons sur
 * lesquelles portent les questions, chacune avec son état et son lien pour la revoir, puis le
 * bouton. On sait sur quoi l'on va être interrogé avant de commencer.
 */
export function EvaluationBriefing({
  course,
  progress,
  onStart,
  isStarting,
}: {
  course: CourseResponse;
  progress: CourseProgressResponse | null;
  onStart: () => void;
  isStarting: boolean;
}) {
  const figures = figuresOf(progress);
  const isPassed = (slug: string) =>
    progress?.lessons.find((state) => state.lesson.slug === slug)?.isPassed === true;
  return (
    <section
      aria-label="Avant de commencer"
      className="flex flex-col gap-6 rounded-card surface-glass border p-5"
    >
      {figures.length > 0 && <KeyFigures label="Où j'en suis" figures={figures} />}
      <div className="flex flex-col gap-3">
        <h2 className="font-display text-xl text-text">Ce qui est évalué</h2>
        <ol className="gap-x-6 text-sm md:columns-2">
          {course.lessons.map((lesson, index) => (
            <li key={lesson.slug} className="flex break-inside-avoid items-start gap-2 pb-2">
              <span className="w-5 shrink-0 text-right font-numeric text-text-muted">
                {String(index + 1)}
              </span>
              {isPassed(lesson.slug) ? (
                <CheckCircle2
                  size={16}
                  aria-label="Validée"
                  className="mt-0.5 shrink-0 text-gain-text"
                />
              ) : (
                <Circle
                  size={16}
                  aria-label="À valider"
                  className="mt-0.5 shrink-0 text-text-muted"
                />
              )}
              <Link
                to={lessonPath(lesson.slug)}
                className="text-text underline-offset-4 hover:underline"
              >
                {lesson.title}
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-text-muted">
          Chaque réponse est expliquée après la correction. Chaque évaluation est un nouveau tirage.
        </p>
        <Button onClick={onStart} disabled={isStarting}>
          {isStarting ? "Tirage des questions…" : "Commencer l'évaluation"}
        </Button>
      </div>
    </section>
  );
}
