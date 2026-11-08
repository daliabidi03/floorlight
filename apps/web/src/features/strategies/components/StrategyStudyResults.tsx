import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePathsStudy, useTuningStudy, useUncertaintyStudy } from "../hooks/useRobustnessStudy";
import { PathsStudyView } from "./PathsStudyView";
import { TuningStudyView } from "./TuningStudyView";
import { UncertaintyStudyView } from "./UncertaintyStudyView";

interface StrategyStudyResultsProps {
  pathsId: string | null;
  tuningId: string | null;
  uncertaintyId: string | null;
}

/** Le test de robustesse affiché : lancé ici, ou rouvert depuis « Mes analyses ». */
export function StrategyStudyResults({
  pathsId,
  tuningId,
  uncertaintyId,
}: StrategyStudyResultsProps) {
  const paths = usePathsStudy(pathsId);
  const tuning = useTuningStudy(tuningId);
  const uncertainty = useUncertaintyStudy(uncertaintyId);
  const isLoading = paths.isLoading || tuning.isLoading || uncertainty.isLoading;
  const failed = paths.error ?? tuning.error ?? uncertainty.error;
  return (
    <>
      {paths.study !== null && <PathsStudyView study={paths.study} />}
      {tuning.study !== null && <TuningStudyView study={tuning.study} />}
      {uncertainty.study !== null && <UncertaintyStudyView study={uncertainty.study} />}
      {isLoading && <Skeleton className="h-96" />}
      {failed !== null && (
        <ErrorState
          message="Cette étude est introuvable parmi les vôtres."
          onRetry={
            pathsId !== null ? paths.retry : tuningId !== null ? tuning.retry : uncertainty.retry
          }
        />
      )}
    </>
  );
}
