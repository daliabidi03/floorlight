import { CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { formatDateTime } from "@/shared/i18n/format";
import type { QuestionRequest, QuestionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";

import { QuestionEditorModal } from "./QuestionEditorModal";

interface QuizQuestionsPanelProps {
  questions: QuestionResponse[];
  minQuestions: number;
  isSaving: boolean;
  problem: string | null;
  onSave: (position: number | null, question: QuestionRequest, onSaved: () => void) => void;
  onArchive: (position: number) => void;
  onEditorOpen: () => void;
}

function QuestionCard({ question }: { question: QuestionResponse }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium">{question.prompt}</p>
      <ol className="flex flex-col gap-1 text-sm">
        {question.choices.map((choice, index) => (
          <li
            key={choice}
            className={
              index === question.answerIndex ? "flex gap-1 text-gain-text" : "pl-5 text-text-muted"
            }
          >
            {index === question.answerIndex && <CheckCircle2 size={16} aria-hidden="true" />}
            {choice}
            {index === question.answerIndex && <span className="sr-only">(bonne réponse)</span>}
          </li>
        ))}
      </ol>
      <p className="text-sm text-text-muted">{question.explanation}</p>
    </div>
  );
}

/**
 * Le quiz d'une leçon (FOR-08, ADR-027 D3) : les questions posées, puis celles retirées, gardées
 * pour l'historique des élèves. Ajouter, modifier (remplacer) ou retirer une question.
 */
export function QuizQuestionsPanel({
  questions,
  minQuestions,
  isSaving,
  problem,
  onSave,
  onArchive,
  onEditorOpen,
}: QuizQuestionsPanelProps) {
  const [editing, setEditing] = useState<QuestionResponse | null | undefined>(undefined);
  const active = questions.filter((question) => question.archivedAt === null);
  const retired = questions.filter((question) => question.archivedAt !== null);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-muted">
          {active.length} {active.length > 1 ? "questions posées" : "question posée"} ; une leçon
          publiée en garde au moins {minQuestions}.
        </p>
        <Button
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            onEditorOpen();
            setEditing(null);
          }}
        >
          Ajouter une question
        </Button>
      </div>
      {active.length === 0 ? (
        <EmptyState
          title="Aucune question"
          description={`Écrivez au moins ${String(minQuestions)} questions, chacune avec son explication, pour publier la leçon.`}
        />
      ) : (
        <ol aria-label="Questions posées" className="flex flex-col gap-3">
          {active.map((question) => (
            <li
              key={question.position}
              className="flex flex-col gap-3 rounded-card border border-border p-4"
            >
              <QuestionCard question={question} />
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pencil size={16} aria-hidden="true" />}
                  aria-label={`Modifier la question « ${question.prompt} »`}
                  onClick={() => {
                    onEditorOpen();
                    setEditing(question);
                  }}
                >
                  Modifier
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={16} aria-hidden="true" />}
                  aria-label={`Retirer la question « ${question.prompt} »`}
                  disabled={isSaving}
                  onClick={() => {
                    onArchive(question.position);
                  }}
                >
                  Retirer
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {retired.length > 0 && (
        <details className="rounded-card border border-border p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Questions retirées ({retired.length}), gardées pour l'historique des élèves
          </summary>
          <ol className="mt-3 flex flex-col gap-3">
            {retired.map((question) => (
              <li
                key={question.position}
                className="flex flex-col gap-1 border-t border-border pt-3"
              >
                <QuestionCard question={question} />
                <p className="text-xs text-text-muted">
                  Retirée le {formatDateTime(question.archivedAt ?? "")}
                </p>
              </li>
            ))}
          </ol>
        </details>
      )}
      {editing !== undefined && (
        <QuestionEditorModal
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(undefined);
            }
          }}
          question={editing}
          isSaving={isSaving}
          problem={problem}
          onSave={(question) => {
            onSave(editing === null ? null : editing.position, question, () => {
              setEditing(undefined);
            });
          }}
        />
      )}
    </div>
  );
}
