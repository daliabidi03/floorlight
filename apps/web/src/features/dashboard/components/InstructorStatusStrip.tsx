import { useCompetitions } from "@/features/arena/hooks/useCompetitions";
import { useGetClassroomOverview } from "@/shared/lib/api/generated/core-api";

import { instructorReadings } from "../utils/instructor-readings";
import { StatusStrip } from "./StatusStrip";

/** Les apprenants à accompagner et le parcours à reprendre, avant les marchés. */
export function InstructorStatusStrip() {
  const overview = useGetClassroomOverview();
  const { competitions } = useCompetitions();
  return (
    <StatusStrip
      label="Votre classe en bref"
      readings={instructorReadings(
        overview.data?.status === 200 ? overview.data.data : null,
        competitions,
      )}
    />
  );
}
