import { geoCircle, geoEqualEarth, geoGraticule10, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import landTopology from "world-atlas/land-110m.json";

import type { PlaceHub } from "./planet";
import { nightCenter } from "./solar-position";

/**
 * Géométrie de « La planète des marchés » (EXT-11) : projection Equal Earth (les surfaces y sont
 * justes), terres de Natural Earth 1:110m (domaine public, paquet world-atlas), graticule de 10°
 * (la « grille de terminal »), nuit et flux. Calculé une fois ; seule la nuit change, chaque minute.
 */
export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 480;
const MARGIN = 8;
const NIGHT_RADIUS_DEGREES = 90;

const SPHERE = { type: "Sphere" } as const;
const projection = geoEqualEarth().fitExtent(
  [
    [MARGIN, MARGIN],
    [MAP_WIDTH - MARGIN, MAP_HEIGHT - MARGIN],
  ],
  SPHERE,
);
const toPath = geoPath(projection);
const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>;

export const SPHERE_PATH = toPath(SPHERE) ?? "";
export const GRATICULE_PATH = toPath(geoGraticule10()) ?? "";
export const LAND_PATH = toPath(feature(topology, topology.objects.land)) ?? "";

/** Point de la carte (unités du viewBox) d'une longitude et d'une latitude. */
export function projectPoint(longitude: number, latitude: number): [number, number] {
  const point = projection([longitude, latitude]);
  return point ?? [0, 0];
}

/** La nuit au moment donné : le disque de 90° autour du point opposé au soleil. */
export function nightPath(moment: Date): string {
  const center = nightCenter(moment);
  return (
    toPath(
      geoCircle().center([center.longitude, center.latitude]).radius(NIGHT_RADIUS_DEGREES)(),
    ) ?? ""
  );
}

/** Un flux lumineux entre deux villes : l'arc de grand cercle, le plus court chemin sur le globe. */
export function flowPath(from: PlaceHub, to: PlaceHub): string {
  return (
    toPath({
      type: "LineString",
      coordinates: [
        [from.longitude, from.latitude],
        [to.longitude, to.latitude],
      ],
    }) ?? ""
  );
}
