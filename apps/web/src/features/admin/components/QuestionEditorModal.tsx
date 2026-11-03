import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import type { QuestionRequest, QuestionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

const MIN_CHOICES = 3;
const MAX_CHOICES = 5;

interface QuestionEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** La question remplacée ; null pour en ajouter une. */
  question: QuestionResponse | null;
  onSave: (question: QuestionRequest) => void;
  isSaving: boolean;
  problem: string | null;
}

/**
 * Une question de quiz (FOR-08) : un énoncé, de 3 à 5 réponses, la bonne, et l'explication montrée
 * après la réponse. Modifier une question la remplace : l'ancienne reste dans l'historique des
 * élèves (ADR-027 D3).
 */
export function QuestionEditorModal({
  open,
  onOpenChange,
  question,
  onSave,
  isSaving,
  problem,
}: QuestionEditorModalProps) {
  const [prompt, setPrompt] = useState(question?.prompt ?? "");
  const [choices, setChoices] = useState<string[]>(question?.choices ?? ["", "", ""]);
  const [answerIndex, setAnswerIndex] = useState(question?.answerIndex ?? 0);
  const [explanation, setExplanation] = useState(question?.explanation ?? "");
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      isWide
      title={
        question === null
          ? "Ajouter une question"
          : `Modifier la question ${String(question.position)}`
      }
      description={
        question === null
          ? "Elle s'ajoute au quiz de la leçon."
          : "L'ancienne question est retirée et la nouvelle ajoutée : les tentatives passées gardent celle qu'elles ont posée."
      }
      footer={
        <Button
          disabled={isSaving}
          onClick={() => {
            onSave({ prompt, choices, answerIndex, explanation });
          }}
        >
          {question === null ? "Ajouter la question" : "Remplacer la question"}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {problem !== null && (
          <Notice tone="error" title="Question non enregistrée">
            {problem}
          </Notice>
        )}
        <TextAreaField
          label="Énoncé"
          rows={2}
          maxLength={400}
          value={prompt}
          onChange={(event) => {
            setPrompt(event.target.value);
          }}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Réponses (cochez la bonne)</legend>
          {choices.map((choice, index) => (
            <div key={index} className="flex items-end gap-2">
              <input
                type="radio"
                name="bonne-reponse"
                className="mb-3 size-4 accent-[var(--accent)]"
                aria-label={`La réponse ${String(index + 1)} est la bonne`}
                checked={answerIndex === index}
                onChange={() => {
                  setAnswerIndex(index);
                }}
              />
              <div className="flex-1">
                <TextField
                  label={`Réponse ${String(index + 1)}`}
                  value={choice}
                  onChange={(event) => {
                    setChoices(choices.map((old, at) => (at === index ? event.target.value : old)));
                  }}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Retirer la réponse ${String(index + 1)}`}
                disabled={choices.length <= MIN_CHOICES}
                onClick={() => {
                  setChoices(choices.filter((_, at) => at !== index));
                  setAnswerIndex(
                    answerIndex > index
                      ? answerIndex - 1
                      : Math.min(answerIndex, choices.length - 2),
                  );
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            className="w-fit"
            icon={<Plus size={16} aria-hidden="true" />}
            disabled={choices.length >= MAX_CHOICES}
            onClick={() => {
              setChoices([...choices, ""]);
            }}
          >
            Ajouter une réponse
          </Button>
        </fieldset>
        <TextAreaField
          label="Explication de la bonne réponse"
          rows={3}
          maxLength={600}
          value={explanation}
          onChange={(event) => {
            setExplanation(event.target.value);
          }}
        />
      </div>
    </Modal>
  );
}
