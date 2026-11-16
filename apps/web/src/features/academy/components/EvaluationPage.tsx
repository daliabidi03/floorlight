import { useState } from "react";
import { Link, useParams } from "react-router";

import { BackLink } from "@/shared/ui/BackLink";
import type { EvaluationResponse, QuizResultResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCourses } from "../hooks/useCourses";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { useStartEvaluationAction, useSubmitEvaluationAction } from "../hooks/useEvaluation";
import { levelOfSlug } from "../utils/academy-text";
import { EvaluationBriefing } from "./EvaluationBriefing";
import { QuizForm } from "./quiz/QuizForm";
import { QuizResults } from "./quiz/QuizResults";

/**
 * Évaluation de fin de parcours (FOR-08, ADR-023 D8) : 10 questions tirées au sort parmi les quiz
 * des leçons, réparties sur tout le parcours ; 7 bonnes réponses le valident. Chaque nouvelle
 * évaluation est un nouveau tirage, corrigé une seule fois.
 */
export function EvaluationPage() {
  const { level: levelSlug = "" } = useParams();
  const level = levelOfSlug(levelSlug);
  const { courses, error: coursesError, retry: retryCourses } = useCourses();
  const course = courses?.find((item) => item.level === level) ?? null;
  const { progress } = useLearningProgress();
  const courseProgress = progress?.courses.find((item) => item.level === level) ?? null;
  const start = useStartEvaluationAction();
  const submit = useSubmitEvaluationAction();
  const [evaluation, setEvaluation] = useState<EvaluationResponse | null>(null);
  const [result, setResult] = useState<QuizResultResponse | null>(null);
  const title = course === null ? "Évaluation finale" : `Évaluation finale : ${course.title}`;
  const problem = start.error ?? submit.error;

  function begin() {
    if (level === null) {
      return;
    }
    setResult(null);
    submit.reset();
    start.mutate(
      { level },
      {
        onSuccess: (response) => {
          setEvaluation(response.data);
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/academy" label="Académie" />
      {level === null ? (
        <EmptyState
          title="Parcours introuvable"
          description="Cette évaluation n'existe pas. Choisissez un parcours dans l'Académie."
          action={
            <Link to="/academy" className="font-medium text-accent-text underline">
              Voir les parcours
            </Link>
          }
        />
      ) : (
        <>
          <PageHeader
            title={title}
            description="10 questions tirées au sort ; 7 bonnes réponses valident le parcours."
          />
          {problem !== null && (
            <ErrorState
              message={toProblem(problem).detail}
              correlationId={toProblem(problem).correlationId}
            />
          )}
          {evaluation === null &&
            (course !== null ? (
              <EvaluationBriefing
                course={course}
                progress={courseProgress}
                onStart={begin}
                isStarting={start.isPending}
              />
            ) : coursesError !== null ? (
              <ErrorState message={toProblem(coursesError).detail} onRetry={retryCourses} />
            ) : (
              <Skeleton className="h-80 w-full" />
            ))}
          {evaluation !== null && result === null && (
            <section
              aria-label="Questions de l'évaluation"
              className="rounded-card surface-glass border p-5"
            >
              <QuizForm
                key={evaluation.attemptId}
                questions={evaluation.questions}
                requiredScore={evaluation.requiredScore}
                isSubmitting={submit.isPending}
                submitLabel="Rendre ma copie"
                onSubmit={(answers) => {
                  submit.mutate(
                    { attemptId: evaluation.attemptId, data: { answers } },
                    {
                      onSuccess: (response) => {
                        setResult(response.data);
                      },
                    },
                  );
                }}
              />
            </section>
          )}
          {result !== null && (
            <section
              aria-label="Correction de l'évaluation"
              className="rounded-card surface-glass border p-5"
            >
              <QuizResults
                result={result}
                successText={`le parcours ${course?.title ?? ""} est validé`}
                retryLabel="Nouvelle évaluation"
                onRetry={begin}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
