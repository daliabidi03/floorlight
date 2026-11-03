import { useState } from "react";

import type { CourseTextResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

interface CourseEditorModalProps {
  course: CourseTextResponse;
  onSave: (title: string, summary: string, onSaved: () => void) => void;
  isSaving: boolean;
  problem: string | null;
}

/** Le titre et le résumé d'un parcours (ADM-03) : les trois niveaux restent fixes. */
export function CourseEditorModal({ course, onSave, isSaving, problem }: CourseEditorModalProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(course.title);
  const [summary, setSummary] = useState(course.summary);
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTitle(course.title);
        setSummary(course.summary);
      }}
      trigger={
        <Button variant="secondary" size="sm" aria-label={`Modifier le parcours ${course.title}`}>
          Modifier
        </Button>
      }
      title={`Parcours ${course.title}`}
      description="Ce que voient les élèves en tête du parcours, dans l'Académie."
      footer={
        <Button
          disabled={isSaving}
          onClick={() => {
            onSave(title, summary, () => {
              setOpen(false);
            });
          }}
        >
          Enregistrer
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {problem !== null && (
          <Notice tone="error" title="Parcours non enregistré">
            {problem}
          </Notice>
        )}
        <TextField
          label="Titre"
          value={title}
          maxLength={60}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
        <TextAreaField
          label="Résumé"
          value={summary}
          maxLength={300}
          rows={3}
          onChange={(event) => {
            setSummary(event.target.value);
          }}
        />
      </div>
    </Modal>
  );
}
