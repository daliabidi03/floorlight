import { useState } from "react";
import { Link } from "react-router";

import type { AssistantTermResponse } from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { useAssistant } from "../hooks/useAssistant";

function TermAnswer({ term }: { term: AssistantTermResponse }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="font-medium text-text">{term.term}</p>
      <p className="text-text">{term.definition}</p>
      <p className="text-text-muted">Exemple : {term.example}</p>
      {term.lessonSlug !== null && term.lessonTitle !== null && (
        <Link to={lessonPath(term.lessonSlug)} className="underline">
          La leçon : {term.lessonTitle}
        </Link>
      )}
    </div>
  );
}

/**
 * Besoin d'une explication ? Pour un mot, l'assistant répond avec le glossaire et les leçons, et il dit quand il ne
 * sait pas (EXT-09). Il ne parle à aucun service externe.
 */
export function AssistantCard({ isStacked = false }: { isStacked?: boolean }) {
  const { isEnabled, ask, isAsking, reply, problem } = useAssistant();
  const [question, setQuestion] = useState("");
  if (!isEnabled) {
    return null;
  }
  const answer = reply?.answer ?? null;
  return (
    <Card
      title="Besoin d'une explication ?"
      description="Un mot de vocabulaire : la réponse vient du glossaire et des leçons, sans quitter la plateforme."
      headingLevel={2}
    >
      <form
        className={
          isStacked ? "flex flex-col gap-3" : "flex flex-col gap-3 sm:flex-row sm:items-end"
        }
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim() !== "") {
            ask(question);
          }
        }}
      >
        <TextField
          label="Votre question"
          className="grow"
          maxLength={200}
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value);
          }}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={isAsking}
          className={isStacked ? "self-start" : undefined}
        >
          Demander
        </Button>
      </form>
      <div aria-live="polite" className="mt-3 flex flex-col gap-3">
        {answer !== null && <TermAnswer term={answer} />}
        {reply !== null && answer === null && (
          <Notice tone="info" title="Ce mot n'est pas dans le glossaire">
            Je ne réponds qu'avec le glossaire de l'Académie. Essayez un autre mot, ou parcourez les
            leçons.
          </Notice>
        )}
        {reply !== null && reply.related.length > 0 && (
          <p className="text-sm text-text-muted">
            Voir aussi : {reply.related.map((term) => term.term).join(", ")}.
          </p>
        )}
        {problem !== null && (
          <Notice tone="error" title="Question refusée">
            {problem}
          </Notice>
        )}
      </div>
    </Card>
  );
}
