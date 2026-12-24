import type { ReactNode } from "react";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";

import type { RoleOverview } from "../utils/role-overview";
import { RoleHero } from "./command-center/RoleHero";
import { StepsPanel } from "./command-center/StepsPanel";

/** La première rangée d'un rôle : sa carte vedette, puis ce qu'il a à faire. */
export function RoleHeroRow({
  overview,
  badge,
  onRetry,
}: {
  overview: RoleOverview;
  badge?: ReactNode;
  onRetry?: (() => void) | undefined;
}) {
  const canOpen = useCanOpen();
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <RoleHero overview={overview} badge={badge} onRetry={onRetry} />
      <StepsPanel
        id="zone-todo"
        title="À faire"
        lines={overview.steps.filter((step) => canOpen(step.to))}
      />
    </div>
  );
}
