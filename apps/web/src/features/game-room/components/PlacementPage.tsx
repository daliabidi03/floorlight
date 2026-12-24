import { Compass } from "lucide-react";
import { useState } from "react";

import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { usePlacement } from "../hooks/usePlacement";
import { GAME_ROOM_PATH } from "../utils/game-room-paths";
import { PlacementIntro } from "./PlacementIntro";
import { PlacementQuestions } from "./PlacementQuestions";
import { PlacementResult } from "./PlacementResult";

/**
 * Le test de niveau (EXT-249, ADR-118) : 16 questions pour commencer la Salle des jeux au bon
 * niveau. Trois étapes sur la même adresse : avant, les questions, le résultat.
 */
export function PlacementPage() {
  const placement = usePlacement();
  const [hasStarted, setStarted] = useState(false);
  const { test, correction } = placement;
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[
          { label: "Formation" },
          { label: "Salle des jeux", to: GAME_ROOM_PATH },
          { label: "Test de niveau" },
        ]}
        icon={<Compass size={30} />}
        iconTone="info"
        title="Test de niveau"
      />
      {placement.error !== null && test === null && (
        <ErrorState message={toProblem(placement.error).detail} onRetry={placement.retry} />
      )}
      {placement.submitError !== null && (
        <ErrorState message={toProblem(placement.submitError).detail} />
      )}
      {placement.isLoading && <Skeleton className="h-80 w-full max-w-3xl" />}
      {correction !== null ? (
        <PlacementResult correction={correction} />
      ) : (
        test !== null &&
        (hasStarted && test.questions.length > 0 ? (
          <PlacementQuestions
            questions={test.questions}
            onSubmit={placement.submit}
            isSubmitting={placement.isSubmitting}
          />
        ) : (
          <PlacementIntro
            test={test}
            onStart={() => {
              setStarted(true);
            }}
          />
        ))
      )}
    </div>
  );
}
