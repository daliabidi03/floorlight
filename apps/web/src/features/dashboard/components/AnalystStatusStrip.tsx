import { useLatestStress } from "../hooks/useLatestStress";
import { analystReadings } from "../utils/analyst-dashboard";
import { StatusStrip } from "./StatusStrip";

/** Le dernier résultat, les seuils franchis et les analyses en cours, avant les marchés. */
export function AnalystStatusStrip() {
  const { runs, stress } = useLatestStress();
  return (
    <StatusStrip
      label="Vos analyses en bref"
      readings={analystReadings(runs, stress, new Date())}
    />
  );
}
