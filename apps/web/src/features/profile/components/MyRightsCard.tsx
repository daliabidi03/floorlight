import { Check, Compass } from "lucide-react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { ROLE_LABELS, dashboardRoleOf } from "@/features/dashboard/utils/dashboard-role";
import { useTourStore } from "@/features/tour/hooks/useTourStore";
import { toProblem } from "@/shared/lib/api/problem";
import { useListMyPermissions } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * « Mes droits » (EXT-125) : ce que mon rôle permet, en français simple, lu dans mes permissions
 * effectives ; puis la visite de mon rôle, à relancer quand je veux.
 */
export function MyRightsCard() {
  const { account } = useCurrentUser();
  const query = useListMyPermissions();
  const start = useTourStore((state) => state.start);
  const role = dashboardRoleOf(account?.roles ?? []);
  const permissions = query.data?.status === 200 ? query.data.data : null;
  const problem = query.error === null ? null : toProblem(query.error);
  return (
    <Card
      title="Ce que mon rôle permet"
      description={`Votre rôle : ${ROLE_LABELS[role]}. Le serveur vérifie chacun de ces droits.`}
      actions={
        <Button
          variant="secondary"
          size="sm"
          icon={<Compass size={16} aria-hidden="true" />}
          onClick={() => {
            start(false, account?.id);
          }}
        >
          Relancer la visite
        </Button>
      }
    >
      {permissions !== null && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Ce que mon rôle permet">
          {permissions.map((permission) => (
            <li key={permission.code} className="flex items-start gap-2 text-sm text-text">
              <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
              {permission.description}
            </li>
          ))}
        </ul>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={() => void query.refetch()}
        />
      )}
      {permissions === null && problem === null && <Skeleton className="h-24 w-full" />}
    </Card>
  );
}
