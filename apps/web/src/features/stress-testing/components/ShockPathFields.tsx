import { RangeField } from "@/shared/ui/RangeField";

import { useShockBounds } from "../hooks/useScenarios";
import { shockText, type ShockPaths } from "../utils/scenario-editor";

const SLIDER_STEP = 0.5;

interface ShockPathFieldsProps {
  horizon: number;
  paths: ShockPaths;
  onChange: (paths: ShockPaths) => void;
}

/** Les curseurs d'un scénario : une ligne par variable, une colonne par année (ST-SCN-01). */
export function ShockPathFields({ horizon, paths, onChange }: ShockPathFieldsProps) {
  const { bounds } = useShockBounds();
  const years = Array.from({ length: horizon }, (_, year) => year);
  return (
    <div className="flex flex-col gap-6">
      {bounds?.map((bound) => (
        <fieldset key={bound.variable} className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text">{bound.label}</legend>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-3">
            {years.map((year) => {
              const value = paths[bound.variable]?.[year] ?? 0;
              return (
                <RangeField
                  key={year}
                  // La vraie année de l'écart (EXT-70), donnée par l'API avec les bornes
                  label={String(bound.years[year] ?? year + 1)}
                  value={value}
                  min={bound.minimum}
                  max={bound.maximum}
                  step={SLIDER_STEP}
                  valueText={shockText(value, bound.unit)}
                  onChange={(next) => {
                    const path = [...(paths[bound.variable] ?? [0, 0, 0])];
                    path[year] = next;
                    onChange({ ...paths, [bound.variable]: path });
                  }}
                />
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
