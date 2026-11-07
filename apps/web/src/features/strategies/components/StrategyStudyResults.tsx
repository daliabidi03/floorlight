import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePathsStudy, useTuningStudy } from "../hooks/useRobustnessStudy";
import { PathsStudyView } from "./PathsStudyView";
import { TuningStudyView } from "./TuningStudyView";

interface StrategyStudyResultsProps {
  pathsId: string | null;
  tuningId: string | null;
}

/** Le test de robustesse affiché : lancé ici, ou rouvert depuis « Mes analyses ». */
export function StrategyStudyResults({ pathsId, tuningId }: StrategyStudyResultsProps) {
  const paths = usePathsStudy(pathsId);
  const tuning = useTuningStudy(tuningId);
  const isLoading = paths.isLoading || tuning.isLoading;
  const failed = paths.error ?? tuning.error;
  return (
    <>
      {paths.study !== null && <PathsStudyView study={paths.study} />}
      {tuning.study !== null && <TuningStudyView study={tuning.study} />}
      {isLoading && <Skeleton className="h-96" />}
      {failed !== null && (
        <ErrorState
          message="Cette étude est introuvable parmi les vôtres."
          onRetry={pathsId !== null ? paths.retry : tuning.retry}
        />
      )}
    </>
  );
}
