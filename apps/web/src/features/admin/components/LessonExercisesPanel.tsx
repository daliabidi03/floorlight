import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import { useState } from "react";

import type {
  ExerciseCheckKindResponse,
  ExerciseContentResponse,
  ExerciseRequest,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";

import { ExerciseEditorModal } from "./ExerciseEditorModal";

interface LessonExercisesPanelProps {
  exercises: ExerciseContentResponse[];
  checks: ExerciseCheckKindResponse[];
  isSaving: boolean;
  problem: string | null;
  onSave: (code: string | null, exercise: ExerciseRequest, onSaved: () => void) => void;
  onSetArchived: (code: string, isArchived: boolean) => void;
  onEditorOpen: () => void;
}

/** Les exercices pratiques d'une leçon (FOR-03, ADR-027 D4) : ajouter, modifier, archiver, rétablir. */
export function LessonExercisesPanel({
  exercises,
  checks,
  isSaving,
  problem,
  onSave,
  onSetArchived,
  onEditorOpen,
}: LessonExercisesPanelProps) {
  const [editing, setEditing] = useState<ExerciseContentResponse | null | undefined>(undefined);
  return (
    <div className="flex flex-col gap-4">
      <Button
        className="w-fit"
        icon={<Plus size={16} aria-hidden="true" />}
        onClick={() => {
          onEditorOpen();
          setEditing(null);
        }}
      >
        Ajouter un exercice
      </Button>
      {exercises.length === 0 ? (
        <EmptyState
          title="Aucun exercice"
          description="Un exercice se fait dans le simulateur et se corrige sur l'état réel du compte de l'élève."
        />
      ) : (
        <ul aria-label="Exercices de la leçon" className="flex flex-col gap-3">
          {exercises.map((exercise) => {
            const isArchived = exercise.archivedAt !== null;
            return (
              <li
                key={exercise.code}
                className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-border p-4"
              >
                <div className="flex flex-col gap-1">
                  <p className="font-medium">
                    {exercise.title}
                    {isArchived && <span className="ml-2 text-sm text-text-muted">(archivé)</span>}
                  </p>
                  <p className="text-sm text-text-muted">{exercise.instructions}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Pencil size={16} aria-hidden="true" />}
                    aria-label={`Modifier l'exercice « ${exercise.title} »`}
                    onClick={() => {
                      onEditorOpen();
                      setEditing(exercise);
                    }}
                  >
                    Modifier
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isSaving}
                    icon={
                      isArchived ? (
                        <ArchiveRestore size={16} aria-hidden="true" />
                      ) : (
                        <Archive size={16} aria-hidden="true" />
                      )
                    }
                    aria-label={`${isArchived ? "Rétablir" : "Archiver"} l'exercice « ${exercise.title} »`}
                    onClick={() => {
                      onSetArchived(exercise.code, !isArchived);
                    }}
                  >
                    {isArchived ? "Rétablir" : "Archiver"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing !== undefined && (
        <ExerciseEditorModal
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditing(undefined);
            }
          }}
          exercise={editing}
          checks={checks}
          isSaving={isSaving}
          problem={problem}
          onSave={(exercise) => {
            onSave(editing === null ? null : editing.code, exercise, () => {
              setEditing(undefined);
            });
          }}
        />
      )}
    </div>
  );
}
