import { memo, type PointerEvent, useId, useState } from "react";

import type { CountryInflationResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";

import { binOf, formatInflation, INFLATION_BINS } from "../utils/inflation";
import { COUNTRY_SHAPES, SPHERE_OUTLINE, WORLD_HEIGHT, WORLD_WIDTH } from "../utils/world-map";

const TOOLTIP_WIDTH = 220;

interface MapProps {
  countries: CountryInflationResponse[];
  summary: string;
}

/**
 * Carte mondiale de l'inflation (ADR-022 D7) : chaque pays coloré selon sa dernière inflation
 * publiée par la Banque mondiale, sept classes d'une même teinte (échelle séquentielle validée,
 * docs/02 §3), une couleur à part pour « pas de donnée ». Survol : le pays, son chiffre, son année.
 * Le tableau des pays dit tout sans le dessin, au clavier et aux lecteurs d'écran.
 */
export function WorldInflationMap({ countries, summary }: MapProps) {
  const tableId = useId();
  const [isTableShown, setIsTableShown] = useState(false);
  const byCode = new Map(
    countries.flatMap((country) =>
      country.numericCode === null ? [] : [[country.numericCode, country] as const],
    ),
  );
  return (
    <div className="flex flex-col gap-3">
      <InflationShapes byCode={byCode} summary={summary} />
      <ul
        aria-label="Légende de la carte"
        className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted"
      >
        {INFLATION_BINS.map((bin) => (
          <li key={bin.token} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-3 rounded-sm"
              style={{ backgroundColor: `var(${bin.token})` }}
            />
            {bin.label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm border border-border bg-[var(--planet-land)]"
          />
          pas de donnée
        </li>
      </ul>
      <div>
        {/* Le texte du bouton s'aligne sur la légende : la marge négative compense son rembourrage */}
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          aria-expanded={isTableShown}
          aria-controls={tableId}
          onClick={() => {
            setIsTableShown((shown) => !shown);
          }}
        >
          {isTableShown ? "Masquer le tableau des pays" : "Voir les pays en tableau"}
        </Button>
        <div
          id={tableId}
          hidden={!isTableShown}
          className="mt-2 max-h-80 overflow-y-auto rounded-card border border-border"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">
              Inflation de chaque pays, de la plus forte à la plus faible
            </caption>
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium text-text-muted">
                  Pays
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium text-text-muted">
                  Inflation
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium text-text-muted">
                  Année
                </th>
              </tr>
            </thead>
            <tbody>
              {[...countries]
                .sort((left, right) => right.percent - left.percent)
                .map((country) => (
                  <tr key={country.countryCode} className="border-t border-border">
                    <th scope="row" className="px-3 py-1.5 text-left font-normal">
                      {country.countryName}
                    </th>
                    <td className="px-3 py-1.5 text-right font-numeric">
                      {formatInflation(country.percent)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-numeric text-text-muted">
                      {country.year}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** Le dessin, mémorisé : il ne se refait qu'avec les données ou le pays survolé. */
const InflationShapes = memo(function InflationShapes({
  byCode,
  summary,
}: {
  byCode: Map<string, CountryInflationResponse>;
  summary: string;
}) {
  const [hovered, setHovered] = useState<{ code: string; x: number; y: number } | null>(null);
  const country = hovered === null ? undefined : byCode.get(hovered.code);
  const shape =
    hovered === null ? undefined : COUNTRY_SHAPES.find((item) => item.numericCode === hovered.code);

  function pointTo(event: PointerEvent<SVGPathElement>, code: string) {
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (box !== undefined) {
      setHovered({ code, x: event.clientX - box.left, y: event.clientY - box.top });
    }
  }

  return (
    <div
      className="relative"
      onPointerLeave={() => {
        setHovered(null);
      }}
    >
      <svg
        viewBox={`0 0 ${String(WORLD_WIDTH)} ${String(WORLD_HEIGHT)}`}
        role="img"
        aria-label={summary}
        className="block h-auto w-full"
      >
        <path
          d={SPHERE_OUTLINE}
          fill="var(--planet-ocean)"
          className="stroke-border"
          strokeWidth={1}
        />
        {COUNTRY_SHAPES.map((item) => {
          const known = byCode.get(item.numericCode);
          const bin = known === undefined ? undefined : INFLATION_BINS[binOf(known.percent)];
          return (
            <path
              key={item.numericCode}
              d={item.path}
              fill={bin === undefined ? "var(--planet-land)" : `var(${bin.token})`}
              stroke="var(--surface-1)"
              strokeWidth={0.5}
              onPointerMove={(event) => {
                pointTo(event, item.numericCode);
              }}
            />
          );
        })}
      </svg>
      {hovered !== null && shape !== undefined && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 rounded-field border border-border bg-surface-1 px-3 py-2 text-sm shadow-sm"
          style={{
            width: TOOLTIP_WIDTH,
            left: Math.max(0, hovered.x - TOOLTIP_WIDTH / 2),
            top: Math.max(0, hovered.y - 64),
          }}
        >
          <p className="font-medium">{country?.countryName ?? shape.name}</p>
          <p className="font-numeric text-text-muted">
            {country === undefined
              ? "pas de donnée publiée"
              : `${formatInflation(country.percent)} en ${String(country.year)}`}
          </p>
        </div>
      )}
    </div>
  );
});
