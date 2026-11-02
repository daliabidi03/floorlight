import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";

import type { EvaluationResponse, QuizResultResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";

import { useCourses } from "../hooks/useCourses";
import { useStartEvaluationAction, useSubmitEvaluationAction } from "../hooks/useEvaluation";
import { levelOfSlug } from "../utils/academy-text";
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
  const { courses } = useCourses();
  const course = courses?.find((item) => item.level === level) ?? null;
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
      <Link
        to="/academy"
        className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Académie
      </Link>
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
            description="10 questions tirées au sort parmi les quiz des leçons, sur tout le parcours. Il faut 7 bonnes réponses pour le valider."
          />
          {problem !== null && (
            <ErrorState
              message={toProblem(problem).detail}
              correlationId={toProblem(problem).correlationId}
            />
          )}
          {evaluation === null && (
            <section className="flex flex-col items-start gap-4 rounded-card border border-border bg-surface-1 p-5">
              <p className="flex items-start gap-2 text-text">
                <ClipboardCheck
                  size={20}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-accent-text"
                />
                Chaque réponse est expliquée après la correction. Vous pouvez recommencer autant de
                fois que vous voulez : chaque évaluation est un nouveau tirage.
              </p>
              <Button onClick={begin} disabled={start.isPending}>
                {start.isPending ? "Tirage des questions…" : "Commencer l'évaluation"}
              </Button>
            </section>
          )}
          {evaluation !== null && result === null && (
            <section
              aria-label="Questions de l'évaluation"
              className="rounded-card border border-border bg-surface-1 p-5"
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
              className="rounded-card border border-border bg-surface-1 p-5"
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
