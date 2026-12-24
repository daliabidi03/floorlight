import { useAdminBriefing } from "../hooks/useAdminBriefing";
import { adminOverview } from "../utils/role-overview";
import { RoleHeroRow } from "./RoleHeroRow";

/** L'état de la plateforme avant les marchés : services, sources, clients, ordres et erreurs. */
export function AdminHero() {
  const { supervision, sources, statistics, isSupervisionLoading, areSourcesRead } =
    useAdminBriefing();
  return (
    <RoleHeroRow
      overview={adminOverview({
        supervision,
        sources,
        statistics,
        isSupervisionLoading,
        areSourcesRead,
      })}
    />
  );
}
