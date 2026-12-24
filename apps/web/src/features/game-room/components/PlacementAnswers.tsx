import { CheckCircle2, XCircle } from "lucide-react";

import type { PlacementAnswerResponse } from "@/shared/lib/api/generated/market-engine";

/** La correction, question par question : juste ou faux en mots, la bonne réponse et sa raison. */
export function PlacementAnswers({ answers }: { answers: PlacementAnswerResponse[] }) {
  return (
    <ol data-audit-content="" className="flex flex-col divide-y divide-border">
      {answers.map((answer) => (
        <li key={answer.questionCode} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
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
              {answer.prompt}
            </span>
          </p>
          {!answer.isCorrect && (
            <p className="text-sm text-text-muted">
              Votre réponse :{" "}
              {answer.chosenIndex === null ? "Je ne sais pas" : answer.choices[answer.chosenIndex]}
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
  );
}
