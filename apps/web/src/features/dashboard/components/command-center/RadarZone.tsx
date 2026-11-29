import { Link } from "react-router";

import type { RadarEventResponse } from "@/shared/lib/api/generated/core-api";
import { RadarList } from "@/shared/ui/RadarList";

import { ZONE_LINK, ZONE_PANEL } from "./zone-styles";
import { ZoneHeading } from "./ZoneHeading";

/** Zone C, le Radar (EXT-243, B.4) : cinq événements au plus, du plus au moins important. */
export function RadarZone({
  events,
  className,
}: {
  events: RadarEventResponse[];
  className: string;
}) {
  return (
    <section
      aria-labelledby="zone-radar"
      className={`${ZONE_PANEL} gap-1 bg-surface-1 px-5 py-4 ${className}`}
    >
      <ZoneHeading id="zone-radar" title="Radar">
        <Link to="/notifications" className={ZONE_LINK}>
          Tout le fil
        </Link>
      </ZoneHeading>
      {events.length === 0 ? (
        <p className="py-3 text-sm text-text-muted">
          Rien d'inhabituel pour l'instant sur vos positions et les marchés suivis.
        </p>
      ) : (
        <RadarList events={events} />
      )}
    </section>
  );
}
