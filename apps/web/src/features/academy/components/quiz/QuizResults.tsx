import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";

import type { QuizResultResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";

interface QuizResultsProps {
  result: QuizResultResponse;
  /** La phrase dite en cas de réussite : « la leçon est validée ». */
  successText: string;
  onRetry: () => void;
  retryLabel: string;
}

/**
 * La correction d'un quiz (FOR-08) : le score annoncé, puis chaque question avec la réponse
 * choisie, la bonne réponse et son explication. Juste ou faux se lit en mots, pas seulement en couleur.
 */
export function QuizResults({ result, successText, onRetry, retryLabel }: QuizResultsProps) {
  return (
    <div className="flex flex-col gap-5">
      <p
        role="status"
        className={`rounded-card border p-4 font-medium ${result.isPassed ? "border-gain/40 text-gain-text" : "border-loss/40 text-loss-text"}`}
      >
        {result.score} bonnes réponses sur {result.questionCount} :{" "}
        {result.isPassed
          ? `réussi, ${successText}.`
          : `il en faut ${String(result.requiredScore)}. Relisez les explications, puis recommencez.`}
      </p>
      <ol className="flex flex-col gap-4">
        {result.answers.map((answer, index) => (
          <li
            key={`${answer.lessonSlug}-${String(answer.position)}`}
            className="flex flex-col gap-2 rounded-card border border-border p-4"
          >
            <p className="flex items-start gap-2 font-medium text-text">
              {answer.isCorrect ? (
                <CheckCircle2
                  size={18}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-gain-text"
                />
              ) : (
                <XCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-loss-text" />
              )}
              <span>
                <span className="sr-only">{answer.isCorrect ? "Juste. " : "Faux. "}</span>
                Question {index + 1} : {answer.prompt}
              </span>
            </p>
            {!answer.isCorrect && (
              <p className="text-sm text-text-muted">
                Votre réponse : {answer.choices[answer.chosenIndex]}
              </p>
            )}
            <p className="text-sm text-text">
              <span className="font-medium">Bonne réponse :</span>{" "}
              {answer.choices[answer.answerIndex]}
            </p>
            <p className="text-sm text-text-muted">{answer.explanation}</p>
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        icon={<RotateCcw size={16} aria-hidden="true" />}
        onClick={onRetry}
        className="self-start"
      >
        {retryLabel}
      </Button>
    </div>
  );
}
