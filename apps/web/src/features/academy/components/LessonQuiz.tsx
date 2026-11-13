import { useState } from "react";

import type { QuizResultResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLessonQuiz, useSubmitLessonQuizAction } from "../hooks/useLessonQuiz";
import { QuizForm } from "./quiz/QuizForm";
import { QuizResults } from "./quiz/QuizResults";

/**
 * Le quiz d'une leçon (FOR-08) : 5 questions au moins, corrigées par le serveur ; 4 bonnes
 * réponses sur 5 valident la leçon (progression, FOR-07).
 */
export function LessonQuiz({ slug }: { slug: string }) {
  const { quiz, isLoading, error, retry } = useLessonQuiz(slug);
  const submit = useSubmitLessonQuizAction();
  const [result, setResult] = useState<QuizResultResponse | null>(null);
  const [attempt, setAttempt] = useState(0);
  const submitProblem = submit.error === null ? null : toProblem(submit.error);
  return (
    <section
      data-audit-content=""
      aria-labelledby="quiz-de-la-lecon"
      className="flex flex-col gap-4 rounded-card surface-glass border p-5"
    >
      <h2 id="quiz-de-la-lecon" className="text-xl font-semibold text-text">
        Quiz de la leçon
      </h2>
      {isLoading && <Skeleton className="h-64 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {quiz !== null && result === null && (
        <QuizForm
          key={attempt}
          questions={quiz.questions}
          requiredScore={quiz.requiredScore}
          isSubmitting={submit.isPending}
          submitLabel="Vérifier mes réponses"
          onSubmit={(answers) => {
            submit.mutate(
              { slug, data: { answers } },
              {
                onSuccess: (response) => {
                  setResult(response.data);
                },
              },
            );
          }}
        />
      )}
      {submitProblem !== null && result === null && (
        <ErrorState message={submitProblem.detail} correlationId={submitProblem.correlationId} />
      )}
      {result !== null && (
        <QuizResults
          result={result}
          successText="la leçon est validée"
          retryLabel="Recommencer le quiz"
          onRetry={() => {
            setResult(null);
            submit.reset();
            setAttempt((current) => current + 1);
          }}
        />
      )}
    </section>
  );
}
