import { type SyntheticEvent, useEffect, useRef, useState } from "react";

import type {
  PlacementAnswerRequest,
  PlacementQuestionResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";

import { PlacementChoice } from "./PlacementChoice";

/**
 * Les questions du test de niveau (EXT-249), une par écran. `undefined` : pas encore répondu ;
 * `null` : « Je ne sais pas », une vraie réponse. On peut revenir en arrière jusqu'à l'envoi.
 */
export function PlacementQuestions({
  questions,
  onSubmit,
  isSubmitting,
}: {
  questions: PlacementQuestionResponse[];
  onSubmit: (answers: PlacementAnswerRequest[]) => void;
  isSubmitting: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [isMissing, setMissing] = useState(false);
  const prompt = useRef<HTMLLegendElement>(null);
  // La question suivante prend le focus : le lecteur d'écran la lit, le clavier continue
  useEffect(() => {
    prompt.current?.focus();
  }, [index]);

  const question = questions[index];
  if (question === undefined) {
    return null;
  }
  const { code, choices } = question;
  const isLast = index === questions.length - 1;
  const chosen = answers[code];

  function goTo(next: number) {
    setMissing(false);
    setIndex(next);
  }

  function choose(choice: number | null) {
    setMissing(false);
    setAnswers((current) => ({ ...current, [code]: choice }));
  }

  function next(event: SyntheticEvent) {
    event.preventDefault();
    if (chosen === undefined) {
      setMissing(true);
    } else if (isLast) {
      onSubmit(
        questions.map((item) => ({ questionCode: item.code, choice: answers[item.code] ?? null })),
      );
    } else {
      goTo(index + 1);
    }
  }

  return (
    <form
      noValidate
      onSubmit={next}
      className="flex max-w-3xl flex-col gap-5 rounded-card border border-border bg-surface-1 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm text-text-muted">
          Question {index + 1} sur {questions.length}
        </p>
        <div
          role="progressbar"
          aria-label="Avancement du test"
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-valuenow={index + 1}
          className="h-1.5 overflow-hidden rounded-full bg-surface-2"
        >
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${String(((index + 1) / questions.length) * 100)}%` }}
          />
        </div>
      </div>
      <fieldset key={code} className="flex flex-col gap-2">
        <legend
          ref={prompt}
          tabIndex={-1}
          className="mb-3 text-lg font-semibold text-text outline-none"
        >
          {question.prompt}
        </legend>
        {choices.map((choice, rank) => (
          <PlacementChoice
            key={choice}
            name={code}
            label={choice}
            isChecked={chosen === rank}
            onChoose={() => {
              choose(rank);
            }}
          />
        ))}
        <PlacementChoice
          name={code}
          label="Je ne sais pas"
          isChecked={chosen === null}
          onChoose={() => {
            choose(null);
          }}
        />
      </fieldset>
      {isMissing && (
        <p role="alert" className="text-sm text-loss-text">
          Choisissez une réponse, ou « Je ne sais pas ».
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-3">
        <Button
          variant="secondary"
          disabled={index === 0 || isSubmitting}
          onClick={() => {
            goTo(index - 1);
          }}
        >
          Précédente
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Correction…" : isLast ? "Voir mon niveau" : "Suivante"}
        </Button>
      </div>
    </form>
  );
}
