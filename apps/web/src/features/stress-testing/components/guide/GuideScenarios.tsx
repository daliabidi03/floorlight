import { formatNumber } from "@/shared/i18n/format";
import type { ScenarioGuideResponse } from "@/shared/lib/api/generated/risk-lab";
import { ARCHIVE_IMAGES, archiveImageUrl } from "@/shared/lib/archive-images";

import { scenarioImageOf } from "../../utils/scenario-images";

/** Un écart avec son signe, une décimale au plus : « +3 », « −2,6 », « 0 ». */
function signedValue(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${formatNumber(rounded, Number.isInteger(rounded) ? 0 : 1)}`;
}

/** Les côtés réservés de l'image : rien ne bouge à son arrivée. */
const IMAGE_WIDTH = 720;
const IMAGE_HEIGHT = 405;

/**
 * Sur quoi repose chaque scénario (EXT-69) : ses variables, année par année en vraies années, et
 * d'où viennent ses valeurs ; une image d'archive par scénario (EXT-64).
 */
export function GuideScenarios({
  scenarios,
  units,
}: {
  scenarios: ScenarioGuideResponse[];
  /** L'unité de chaque variable, donnée par l'API (« points » ou « % »). */
  units: Record<string, string>;
}) {
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {scenarios.map((scenario) => {
        const image = scenarioImageOf(scenario.code);
        return (
          <li
            key={scenario.code}
            className="flex flex-col gap-3 overflow-hidden rounded-card border border-border bg-surface-1"
          >
            <img
              src={archiveImageUrl(image, 720)}
              alt={ARCHIVE_IMAGES[image].alt}
              width={IMAGE_WIDTH}
              height={IMAGE_HEIGHT}
              loading="lazy"
              decoding="async"
              className="archive-image aspect-[16/9] w-full object-cover"
            />
            <div className="flex flex-1 flex-col gap-3 px-4 pb-4">
              <div className="flex flex-col gap-0.5">
                <h3 className="font-sans text-base font-medium text-text">{scenario.name}</h3>
                <p className="text-sm text-text-muted">{scenario.description}</p>
              </div>
              <table className="w-full text-sm">
                <caption className="sr-only">Les écarts de « {scenario.name} », par année</caption>
                <thead>
                  <tr className="text-xs text-text-muted">
                    <th scope="col" className="py-1 pr-2 text-left font-normal">
                      Variable
                    </th>
                    {scenario.years.map((year) => (
                      <th key={year} scope="col" className="px-1 py-1 text-right font-normal">
                        {year}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {scenario.shocks.map((shock) => (
                    <tr key={shock.variable} className="border-t border-border">
                      <th scope="row" className="py-1 pr-2 text-left font-normal">
                        {shock.label}
                        <span className="text-text-muted">
                          , en {units[shock.variable] ?? "points"}
                        </span>
                      </th>
                      {scenario.years.map((year, index) => (
                        <td
                          key={year}
                          className="px-1 py-1 text-right font-numeric whitespace-nowrap"
                        >
                          {signedValue(shock.values[index] ?? 0)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-auto text-xs text-text-muted">
                <span className="font-medium text-text">D'où viennent ces valeurs : </span>
                {scenario.rationale}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
