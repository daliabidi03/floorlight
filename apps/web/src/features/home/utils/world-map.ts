import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countriesTopology from "world-atlas/countries-110m.json";

/**
 * Contours des pays (Natural Earth 1:110m, domaine public, paquet world-atlas) en projection Equal
 * Earth, la même que la planète des marchés : les surfaces y sont justes. Calculés une fois.
 */
export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 480;
const MARGIN = 8;

const SPHERE = { type: "Sphere" } as const;
const projection = geoEqualEarth().fitExtent(
  [
    [MARGIN, MARGIN],
    [WORLD_WIDTH - MARGIN, WORLD_HEIGHT - MARGIN],
  ],
  SPHERE,
);
const toPath = geoPath(projection);
const topology = countriesTopology as unknown as Topology<{
  countries: GeometryCollection<{ name: string }>;
}>;

export interface CountryShape {
  /** Code ISO 3166-1 numérique, sur trois chiffres (« 788 » pour la Tunisie). */
  numericCode: string;
  name: string;
  path: string;
}

export const SPHERE_OUTLINE = toPath(SPHERE) ?? "";

export const COUNTRY_SHAPES: CountryShape[] = feature(
  topology,
  topology.objects.countries,
).features.flatMap((country) => {
  const path = toPath(country);
  return country.id === undefined || path === null
    ? []
    : [{ numericCode: String(country.id).padStart(3, "0"), name: country.properties.name, path }];
});
