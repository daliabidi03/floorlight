import { Radar } from "lucide-react";

import { useCommandCenter } from "@/features/dashboard/hooks/useCommandCenter";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { RadarList } from "@/shared/ui/RadarList";
import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * Le Radar du Command Center dans le centre des notifications (EXT-243, partie C) : les mêmes
 * événements, triés par importance, lus dans la même lecture agrégée (déjà en cache quand on vient
 * du tableau de bord). Les notifications restent dessous, avec leurs filtres.
 */
export function MarketRadarCard() {
  const { center, isLoading, problem, retry } = useCommandCenter(null);
  return (
    <Card title="Radar" icon={<Radar size={18} />}>
      {isLoading && <Skeleton className="h-32 w-full" />}
      {problem !== null && <ErrorState message={problem.detail} onRetry={retry} />}
      {center !== null &&
        (center.radar.length === 0 ? (
          <p className="text-sm text-text-muted">
            Rien d'inhabituel pour l'instant sur vos positions et les marchés suivis.
          </p>
        ) : (
          <RadarList events={center.radar} />
        ))}
    </Card>
  );
}
