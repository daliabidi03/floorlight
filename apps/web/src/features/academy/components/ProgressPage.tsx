import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Dumbbell,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router";

import type { ActivityResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { toProblem } from "@/shared/lib/api/problem";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLearningProgress } from "../hooks/useLearningProgress";
import { exercisesText } from "../utils/academy-text";
import { CourseProgressBar } from "./CourseProgressBar";

function activityText(entry: ActivityResponse): string {
  const score = `${String(entry.score ?? 0)} sur ${String(entry.questionCount ?? 0)}`;
  const outcome = entry.isPassed === true ? "réussi" : "à retenter";
  switch (entry.kind) {
    case "LESSON_READ":
      return `Leçon lue : ${entry.lesson?.title ?? ""}`;
    case "LESSON_QUIZ":
      return `Quiz « ${entry.lesson?.title ?? ""} » : ${score}, ${outcome}`;
    case "EXERCISE":
      return `Exercice réussi : ${entry.exerciseTitle ?? ""} (${entry.lesson?.title ?? ""})`;
    case "EVALUATION":
      return `Évaluation finale ${entry.courseTitle ?? ""} : ${score}, ${outcome}`;
  }
}

const ACTIVITY_ICONS = {
  LESSON_READ: BookOpen,
  LESSON_QUIZ: CheckCircle2,
  EXERCISE: Dumbbell,
  EVALUATION: ClipboardCheck,
};

/**
 * Ma progression (FOR-07) : par parcours (leçons validées, exercices réussis, évaluation finale),
 * mes scores aux quiz, les compétences acquises et mon historique d'activité.
 */
export function ProgressPage() {
  const { progress, isLoading, error, retry } = useLearningProgress();
  const timezone = usePreferencesStore((state) => state.timezone);
  const scored = (progress?.courses ?? []).flatMap((course) =>
    course.lessons.filter((state) => state.bestScore !== null).map((state) => ({ course, state })),
  );
  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/academy"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Académie
      </Link>
      <PageHeader
        title="Ma progression"
        description="Une leçon est validée par son quiz (4 bonnes réponses sur 5), un parcours par son évaluation finale."
      />
      {isLoading && <Skeleton className="h-96 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {progress !== null && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {progress.courses.map((course) => (
              <Card key={course.level} title={course.title} headingLevel={2}>
                <div className="flex flex-col gap-2">
                  <CourseProgressBar
                    passed={course.passedCount}
                    total={course.lessonCount}
                    label={`Progression du parcours ${course.title}`}
                  />
                  <p className="text-sm text-text-muted">
                    {course.exerciseCount > 0 &&
                      `${exercisesText(course.exercisesPassed, course.exerciseCount)} · `}
                    {course.readCount} {course.readCount > 1 ? "leçons lues" : "leçon lue"} ·{" "}
                    {course.evaluation === null
                      ? "évaluation finale pas encore passée"
                      : `évaluation finale : ${String(course.evaluation.bestScore)} sur ${String(course.evaluation.questionCount)}${course.evaluation.isPassed ? ", validée" : ""}`}
                  </p>
                </div>
              </Card>
            ))}
          </div>
          <Card title="Mes scores aux quiz">
            {scored.length === 0 ? (
              <EmptyState
                title="Aucun quiz pour l'instant"
                description="Chaque leçon se termine par un quiz de 5 questions : votre meilleur score s'affichera ici."
              />
            ) : (
              <table className="w-full text-sm">
                <caption className="sr-only">Meilleur score à chaque quiz passé</caption>
                <thead>
                  <tr className="text-left text-text-muted">
                    <th scope="col" className="py-2 font-medium">
                      Leçon
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Parcours
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Meilleur score
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      État
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {scored.map(({ course, state }) => (
                    <tr key={state.lesson.slug} className="border-t border-border">
                      <td className="py-2">
                        <Link
                          to={lessonPath(state.lesson.slug)}
                          className="text-text underline-offset-2 hover:underline"
                        >
                          {state.lesson.title}
                        </Link>
                      </td>
                      <td className="py-2 text-text-muted">{course.title}</td>
                      <td className="py-2 text-right font-numeric">{state.bestScore} sur 5</td>
                      <td
                        className={`py-2 text-right ${state.isPassed ? "text-gain-text" : "text-text-muted"}`}
                      >
                        {state.isPassed ? "Validée" : "À retenter"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Compétences acquises">
              {progress.skills.length === 0 ? (
                <EmptyState
                  title="Pas encore de compétence"
                  description="Les compétences d'une leçon s'ajoutent ici quand vous réussissez son quiz."
                  icon={<Sparkles size={20} aria-hidden="true" />}
                />
              ) : (
                <ul className="flex flex-col gap-2">
                  {progress.skills.map((skill) => (
                    <li
                      key={`${skill.lesson.slug}-${skill.skill}`}
                      className="flex items-start gap-2"
                    >
                      <CheckCircle2
                        size={18}
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-gain-text"
                      />
                      <span className="flex flex-col">
                        <span className="text-text">{skill.skill}</span>
                        <span className="text-xs text-text-muted">
                          {skill.lesson.title} · {formatDateTime(skill.acquiredAt, timezone)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Mon activité">
              {progress.activity.length === 0 ? (
                <EmptyState
                  title="Rien pour l'instant"
                  description="Ouvrez une leçon de l'Académie : vos lectures, quiz et évaluations s'afficheront ici."
                  action={
                    <Link to="/academy" className="font-medium text-accent-text underline">
                      Voir les parcours
                    </Link>
                  }
                />
              ) : (
                <ol aria-label="Mes dernières actions" className="flex flex-col gap-2">
                  {progress.activity.map((entry, index) => {
                    const Icon = ACTIVITY_ICONS[entry.kind];
                    return (
                      <li
                        key={`${entry.kind}-${entry.at}-${String(index)}`}
                        className="flex items-start gap-2 text-sm"
                      >
                        <Icon
                          size={16}
                          aria-hidden="true"
                          className="mt-0.5 shrink-0 text-text-muted"
                        />
                        <span className="flex flex-col">
                          <span className="text-text">{activityText(entry)}</span>
                          <span className="text-xs text-text-muted">
                            {formatDateTime(entry.at, timezone)}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
