import { useState } from "react";

import type { HomeworkRequest } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { DateField } from "@/shared/ui/DateField";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import { useCourses } from "../hooks/useCourses";

/** Bornes d'un devoir, les mêmes que core-api (Homework). */
const MAX_TITLE_LENGTH = 90;
const MAX_INSTRUCTIONS_LENGTH = 500;
const MAX_LESSONS = 10;

interface HomeworkEditorModalProps {
  onClose: () => void;
  onGive: (request: HomeworkRequest) => void;
  isGiving: boolean;
  problem: string | null;
}

/** Donner un devoir (EXT-244) : un titre, une date de rendu, une à dix leçons. */
export function HomeworkEditorModal({
  onClose,
  onGive,
  isGiving,
  problem,
}: HomeworkEditorModalProps) {
  const { courses } = useCourses();
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [slugs, setSlugs] = useState<string[]>([]);
  const isDated = dueAt !== "" && !Number.isNaN(Date.parse(dueAt));
  const canGive = title.trim() !== "" && isDated && slugs.length > 0 && !isGiving;
  return (
    <Modal
      open
      isWide
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title="Donner un devoir"
      description="Chaque élève passe le quiz des leçons choisies ; la note sur 20 se calcule seule."
      footer={
        <Button
          disabled={!canGive}
          onClick={() => {
            onGive({
              title: title.trim(),
              instructions: instructions.trim(),
              lessonSlugs: slugs,
              dueAt: new Date(dueAt).toISOString(),
            });
          }}
        >
          {isGiving ? "Envoi…" : "Donner le devoir"}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {problem !== null && (
          <Notice tone="error" title="Devoir refusé">
            {problem}
          </Notice>
        )}
        <TextField
          label="Titre"
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
        <DateField label="À rendre avant" hasTime value={dueAt} onValueChange={setDueAt} />
        <TextAreaField
          label="Consigne (facultative)"
          rows={2}
          value={instructions}
          maxLength={MAX_INSTRUCTIONS_LENGTH}
          onChange={(event) => {
            setInstructions(event.target.value);
          }}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text">
            Leçons ({String(slugs.length)} sur {String(MAX_LESSONS)} au plus)
          </legend>
          <div className="flex max-h-60 flex-col gap-1 overflow-y-auto rounded-card border border-border p-3">
            {(courses ?? [])
              .flatMap((course) => course.lessons)
              .map((lesson) => (
                <label key={lesson.slug} className="flex min-h-8 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={slugs.includes(lesson.slug)}
                    disabled={!slugs.includes(lesson.slug) && slugs.length >= MAX_LESSONS}
                    onChange={(event) => {
                      setSlugs((current) =>
                        event.target.checked
                          ? [...current, lesson.slug]
                          : current.filter((slug) => slug !== lesson.slug),
                      );
                    }}
                  />
                  {lesson.title}
                </label>
              ))}
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
