import { memo, type PointerEvent } from "react";

import { classNames } from "@/shared/lib/class-names";

import { openFlows, type PlaceHub } from "../utils/planet";
import {
  flowPath,
  GRATICULE_PATH,
  LAND_PATH,
  MAP_HEIGHT,
  MAP_WIDTH,
  nightPath,
  projectPoint,
  SPHERE_PATH,
} from "../utils/planet-geometry";

/** Distance (unités de la carte) sous laquelle le pointeur désigne une ville. */
const HOVER_RADIUS = 28;

interface PlanetMapProps {
  hubs: PlaceHub[];
  now: Date;
  selectedCity: string | null;
  onSelect: (city: string) => void;
  /** Résumé lu par les lecteurs d'écran à la place du dessin. */
  summary: string;
  isCompact: boolean;
}

/** La ville la plus proche du pointeur, si elle est assez près. */
function nearestHub(hubs: PlaceHub[], x: number, y: number): PlaceHub | null {
  let nearest: PlaceHub | null = null;
  let nearestDistance = HOVER_RADIUS;
  for (const hub of hubs) {
    const [hubX, hubY] = projectPoint(hub.longitude, hub.latitude);
    const distance = Math.hypot(hubX - x, hubY - y);
    if (distance < nearestDistance) {
      nearest = hub;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Les villes de la version compacte (fond de l'accueil) : agrandies pour rester lisibles en petit. */
const COMPACT_MARK_SCALE = 1.7;

/** Une ville : allumée (pleine, avec sa lueur), en pré-ouverture (anneau pointillé) ou éteinte (creuse). */
function HubMark({
  hub,
  isSelected,
  scale,
}: {
  hub: PlaceHub;
  isSelected: boolean;
  scale: number;
}) {
  const [x, y] = projectPoint(hub.longitude, hub.latitude);
  return (
    <g transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}>
      {hub.state === "OPEN" && (
        <>
          <circle r={6} className="animate-planet-glow fill-accent motion-reduce:animate-none" />
          <circle r={4.5} className="fill-accent" />
        </>
      )}
      {hub.state === "PRE_OPEN" && (
        <circle
          r={4.5}
          strokeWidth={1.6}
          strokeDasharray="2 2"
          className="fill-none stroke-accent"
        />
      )}
      {hub.state === "CLOSED" && (
        <circle r={3.5} strokeWidth={1.4} className="fill-surface-1 stroke-text-muted" />
      )}
      {isSelected && <circle r={10} strokeWidth={1.2} className="fill-none stroke-text" />}
    </g>
  );
}

/**
 * Le dessin de « La planète des marchés » (EXT-11) : la Terre en projection Equal Earth, la nuit
 * en temps réel, les villes des places allumées à leur ouverture, et des flux discrets entre les
 * villes ouvertes. Le pointeur désigne la ville la plus proche ; au clavier, la liste des villes
 * (à côté) fait de même. Le dessin est résumé pour les lecteurs d'écran.
 */
export const PlanetMap = memo(function PlanetMap({
  hubs,
  now,
  selectedCity,
  onSelect,
  summary,
  isCompact,
}: PlanetMapProps) {
  const selected = hubs.find((hub) => hub.city === selectedCity) ?? null;

  const pointTo = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * MAP_WIDTH;
    const y = ((event.clientY - box.top) / box.height) * MAP_HEIGHT;
    const hub = nearestHub(hubs, x, y);
    if (hub !== null && hub.city !== selectedCity) {
      onSelect(hub.city);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${String(MAP_WIDTH)} ${String(MAP_HEIGHT)}`}
      role="img"
      aria-label={summary}
      onPointerMove={pointTo}
      onPointerDown={pointTo}
      className="block h-auto w-full"
    >
      <path d={SPHERE_PATH} fill="var(--planet-ocean)" className="stroke-border" strokeWidth={1} />
      <path
        d={GRATICULE_PATH}
        className="fill-none stroke-border"
        strokeWidth={0.5}
        opacity={0.6}
      />
      <path d={LAND_PATH} fill="var(--planet-land)" className="stroke-border" strokeWidth={0.6} />
      <path d={nightPath(now)} fill="var(--planet-night)" />
      {openFlows(hubs).map(([from, to]) => (
        <path
          key={`${from.city}-${to.city}`}
          d={flowPath(from, to)}
          strokeWidth={1.2}
          opacity={0.55}
          className="animate-planet-flow fill-none stroke-accent motion-reduce:animate-none"
        />
      ))}
      {hubs.map((hub) => (
        <HubMark
          key={hub.city}
          hub={hub}
          isSelected={hub.city === selectedCity}
          scale={isCompact ? COMPACT_MARK_SCALE : 1}
        />
      ))}
      {selected !== null && !isCompact && <SelectedLabel hub={selected} />}
    </svg>
  );
});

/** Nom de la ville désignée, à côté de son point, lisible sur les terres comme sur la nuit. */
function SelectedLabel({ hub }: { hub: PlaceHub }) {
  const [x, y] = projectPoint(hub.longitude, hub.latitude);
  const isOnTheRight = x < MAP_WIDTH * 0.8;
  return (
    <text
      x={x + (isOnTheRight ? 14 : -14)}
      y={y + 4}
      textAnchor={isOnTheRight ? "start" : "end"}
      className={classNames("fill-text font-sans text-sm font-medium")}
      paintOrder="stroke"
      stroke="var(--bg)"
      strokeWidth={4}
      strokeLinejoin="round"
    >
      {hub.city}
    </text>
  );
}
