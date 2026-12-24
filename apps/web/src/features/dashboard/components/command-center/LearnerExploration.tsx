import { useCommandCenter } from "../../hooks/useCommandCenter";
import { IntelligenceZone } from "./IntelligenceZone";
import { RadarZone } from "./RadarZone";

/** Le Radar et l'espace d'intelligence de l'apprenant, dans la vue détaillée. */
export function LearnerExploration({ portfolioId }: { portfolioId: string | null }) {
  const { center } = useCommandCenter(portfolioId);
  if (center === null) {
    return null;
  }
  return (
    <div className="flex flex-col gap-6">
      <RadarZone events={center.radar} className="" />
      <IntelligenceZone intelligence={center.intelligence} />
    </div>
  );
}
