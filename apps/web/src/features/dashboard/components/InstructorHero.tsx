import { useCompetitions } from "@/features/arena/hooks/useCompetitions";
import { useGetClassroomOverview } from "@/shared/lib/api/generated/core-api";

import { instructorOverview } from "../utils/role-overview";
import { RoleHeroRow } from "./RoleHeroRow";

/** La classe, les apprenants à accompagner et les concours, avant les marchés. */
export function InstructorHero() {
  const classroom = useGetClassroomOverview();
  const { competitions, error } = useCompetitions();
  const overview = classroom.data?.status === 200 ? classroom.data.data : null;
  return (
    <RoleHeroRow
      overview={instructorOverview(overview, competitions, error !== null)}
      onRetry={
        overview === null && classroom.error !== null ? () => void classroom.refetch() : undefined
      }
    />
  );
}
