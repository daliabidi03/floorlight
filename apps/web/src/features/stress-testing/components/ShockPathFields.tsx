import type { ShockVariable } from "@/shared/lib/api/generated/risk-lab";
import { RangeField } from "@/shared/ui/RangeField";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useShockBounds } from "../hooks/useScenarios";
import { shockText, type ShockPaths } from "../utils/scenario-editor";

const SLIDER_STEP = 0.5;

/** Les variables liées (EXT-167) : celles que le modèle sait déduire, et celles que l'auteur fixe. */
export interface ShockLinking {
  deducible: ReadonlySet<ShockVariable>;
  locked: readonly ShockVariable[];
  deduced: readonly ShockVariable[];
  onLockChange: (variable: ShockVariable, isLocked: boolean) => void;
}

interface ShockPathFieldsProps {
  horizon: number;
  paths: ShockPaths;
  onChange: (paths: ShockPaths) => void;
  linking?: ShockLinking;
}

function orderedBounds<T extends { variable: ShockVariable }>(
  bounds: T[] | null,
  deducible: ReadonlySet<ShockVariable>,
): T[] | null {
  if (bounds === null) {
    return null;
  }
  return [
    ...bounds.filter((bound) => !deducible.has(bound.variable)),
    ...bounds.filter((bound) => deducible.has(bound.variable)),
  ];
}

/** Les curseurs d'un scénario : une ligne par variable, une colonne par année (ST-SCN-01). */
export function ShockPathFields({ horizon, paths, onChange, linking }: ShockPathFieldsProps) {
  const { bounds } = useShockBounds();
  const years = Array.from({ length: horizon }, (_, year) => year);
  // Les causes d'abord, puis ce que le modèle sait déduire : on bouge une cause, on voit sous
  // elle ses conséquences suivre (EXT-167)
  const ordered = linking === undefined ? bounds : orderedBounds(bounds, linking.deducible);
  return (
    <div className="flex flex-col gap-6">
      {ordered?.map((bound) => {
        const isDeducible = linking?.deducible.has(bound.variable) ?? false;
        const isLocked = linking?.locked.includes(bound.variable) ?? false;
        const isDeduced = linking?.deduced.includes(bound.variable) ?? false;
        return (
          <fieldset key={bound.variable} className="flex flex-col gap-2">
            <legend className="flex w-full flex-wrap items-center justify-between gap-2 text-sm font-medium text-text">
              {bound.label}
              {isDeducible && linking !== undefined && (
                <TogglePill
                  label="Déduite"
                  isPressed={!isLocked}
                  onChange={(isPressed) => {
                    linking.onLockChange(bound.variable, !isPressed);
                  }}
                />
              )}
            </legend>
            {isDeduced && !isLocked && (
              <p className="text-xs text-accent-text">
                Suit vos chocs ; bouger un curseur la fixe.
              </p>
            )}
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
                      // L'auteur qui bouge une variable déduite la reprend en main
                      if (isDeducible && !isLocked) {
                        linking?.onLockChange(bound.variable, true);
                      }
                      onChange({ ...paths, [bound.variable]: path });
                    }}
                  />
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
