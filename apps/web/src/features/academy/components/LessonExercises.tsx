import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useLessonExercises } from "../hooks/useLessonExercises";
import { ExerciseCard } from "./ExerciseCard";

const ORDER_PERMISSION = "order:place";

/**
 * Les exercices pratiques d'une leçon (FOR-03, ADR-023 D11), à faire dans le simulateur puis
 * corrigés automatiquement. Une leçon sans exercice n'affiche rien.
 */
export function LessonExercises({ slug }: { slug: string }) {
  const { exercises, isLoading, error, retry } = useLessonExercises(slug);
  const { hasPermission } = useCurrentUser();
  if (exercises !== null && exercises.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="exercices-pratiques" className="flex flex-col gap-4">
      <h2 id="exercices-pratiques" className="text-xl font-semibold text-text">
        Exercices pratiques
      </h2>
      <p className="max-w-prose text-sm text-text-muted">
        Faites-les dans le simulateur, avec votre argent virtuel, puis demandez la correction : elle
        regarde vos ordres, vos protections et vos positions.
      </p>
      {!hasPermission(ORDER_PERMISSION) && (
        <Notice tone="info" title="Exercices réservés aux comptes qui passent des ordres">
          Votre rôle ne passe pas d'ordres : la correction ne trouvera rien à vérifier. Un compte de
          trader peut les faire.
        </Notice>
      )}
      {isLoading && <Skeleton className="h-40 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {exercises !== null && (
        <ul className="flex flex-col gap-3">
          {exercises.map((exercise) => (
            <ExerciseCard key={exercise.code} exercise={exercise} lessonSlug={slug} />
          ))}
        </ul>
      )}
    </section>
  );
}
