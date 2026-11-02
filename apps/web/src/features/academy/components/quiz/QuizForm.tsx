import { useId, useState } from "react";

import type { QuizQuestionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";

interface QuizFormProps {
  questions: QuizQuestionResponse[];
  requiredScore: number;
  onSubmit: (answers: number[]) => void;
  isSubmitting: boolean;
  submitLabel: string;
}

/**
 * Les questions d'un quiz (FOR-08), une par groupe de boutons radio : le clavier passe d'une
 * réponse à l'autre aux flèches. Rien n'est envoyé tant qu'une question reste sans réponse.
 */
export function QuizForm({
  questions,
  requiredScore,
  onSubmit,
  isSubmitting,
  submitLabel,
}: QuizFormProps) {
  const id = useId();
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [isIncomplete, setIncomplete] = useState(false);
  const missing = answers.filter((answer) => answer === null).length;

  function submit() {
    const chosen = answers.filter((answer): answer is number => answer !== null);
    if (chosen.length < questions.length) {
      setIncomplete(true);
      return;
    }
    onSubmit(chosen);
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-5"
    >
      <p className="text-sm text-text-muted">
        {questions.length} questions ; {requiredScore} bonnes réponses pour réussir. Chaque réponse
        est expliquée après la correction.
      </p>
      <ol className="flex flex-col gap-5">
        {questions.map((question, index) => (
          <li key={`${question.lessonSlug}-${String(question.position)}`}>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 font-medium text-text">
                <span className="text-text-muted">Question {index + 1} :</span> {question.prompt}
              </legend>
              {question.choices.map((choice, choiceIndex) => {
                const inputId = `${id}-${String(index)}-${String(choiceIndex)}`;
                return (
                  <label
                    key={choice}
                    htmlFor={inputId}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field border border-border px-3 py-2 text-text has-[:checked]:border-accent has-[:checked]:bg-surface-2"
                  >
                    <input
                      id={inputId}
                      type="radio"
                      name={`${id}-${String(index)}`}
                      checked={answers[index] === choiceIndex}
                      onChange={() => {
                        setAnswers((current) =>
                          current.map((value, at) => (at === index ? choiceIndex : value)),
                        );
                      }}
                      className="size-4 shrink-0 accent-[var(--accent)]"
                    />
                    {choice}
                  </label>
                );
              })}
            </fieldset>
          </li>
        ))}
      </ol>
      {isIncomplete && missing > 0 && (
        <p role="alert" className="text-sm text-loss-text">
          Répondez à toutes les questions : {missing} {missing > 1 ? "restent" : "reste"} sans
          réponse.
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="self-start">
        {isSubmitting ? "Correction…" : submitLabel}
      </Button>
    </form>
  );
}
