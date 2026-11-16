import { CheckCircle2, Circle, ExternalLink } from "lucide-react";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import type { ExerciseResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";

import { useCheckExerciseAction } from "../hooks/useLessonExercises";

interface ExerciseCardProps {
  exercise: ExerciseResponse;
  lessonSlug: string;
}

/**
 * Un exercice pratique (FOR-03) : la consigne, le lien vers l'écran où le faire, puis la
 * vérification sur l'état réel du compte, avec ce qui a été trouvé ou ce qu'il reste à faire.
 */
export function ExerciseCard({ exercise, lessonSlug }: ExerciseCardProps) {
  const check = useCheckExerciseAction(lessonSlug);
  // Un exercice se fait dans un écran de l'apprenant : rien à ouvrir ni à vérifier pour un autre rôle
  const isOpen = useCanOpen()(exercise.simulatorLink.path);
  const result = check.data?.data ?? exercise.lastCheck;
  const problem = check.error === null ? null : toProblem(check.error);
  return (
    <li className="flex flex-col gap-3 rounded-card border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-semibold text-text">{exercise.title}</h3>
        {exercise.isPassed ? (
          <span className="inline-flex items-center gap-1 text-sm text-gain-text">
            <CheckCircle2 size={16} aria-hidden="true" />
            Réussi
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-sm text-text-muted">
            <Circle size={16} aria-hidden="true" />À faire
          </span>
        )}
      </div>
      <p className="text-text">{exercise.instructions}</p>
      {isOpen ? (
        <div className="flex flex-wrap gap-2">
          <ButtonLink
            to={exercise.simulatorLink.path}
            variant="secondary"
            icon={<ExternalLink size={16} aria-hidden="true" />}
          >
            {exercise.simulatorLink.label}
          </ButtonLink>
          <Button
            onClick={() => {
              check.mutate({ code: exercise.code });
            }}
            disabled={check.isPending}
          >
            {check.isPending ? "Vérification…" : "Vérifier mon exercice"}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-text-muted">
          Cet exercice se fait dans le simulateur de l'apprenant : votre rôle le lit sans le faire.
        </p>
      )}
      {result !== null && (
        <p
          role="status"
          className={`rounded-field border p-3 text-sm ${result.isPassed ? "border-gain/40 text-gain-text" : "border-border text-text"}`}
        >
          {result.explanation}
        </p>
      )}
      {problem !== null && (
        <p role="alert" className="text-sm text-loss-text">
          {problem.detail}
        </p>
      )}
    </li>
  );
}
