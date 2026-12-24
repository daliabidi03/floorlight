import { useAdminBriefing } from "../hooks/useAdminBriefing";
import { adminReadings, sourceProblems } from "../utils/admin-readings";
import { StatusStrip } from "./StatusStrip";

/** L'état de la plateforme avant les marchés : services, sources, clients, ordres et erreurs. */
export function AdminStatusStrip() {
  const { supervision, sources, statistics } = useAdminBriefing();
  return (
    <StatusStrip
      label="État de la plateforme"
      readings={adminReadings(supervision, statistics, sourceProblems(supervision, sources))}
    />
  );
}
