import type { ScenarioResponse, Severity } from "@/shared/lib/api/generated/risk-lab";
import { CardHint } from "@/shared/ui/CardHint";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { SEVERITY_LABELS, SEVERITY_ORDER, shockValue } from "../utils/analyses";

/**
 * Le niveau de sévérité (EXT-135) : Faible, Modéré, Sévère. Sous le choix, les chocs de chaque
 * scénario choisi à ce niveau, année par année, et pourquoi ce facteur (derrière ⓘ).
 */
export function SeveritySelector({
  value,
  onChange,
  scenarios,
}: {
  value: Severity;
  onChange: (severity: Severity) => void;
  scenarios: ScenarioResponse[];
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium text-text">Sévérité</legend>
      <SegmentedControl<Severity>
        label="Niveau de sévérité"
        value={value}
        onChange={onChange}
        options={SEVERITY_ORDER.map((severity) => ({
          value: severity,
          label: SEVERITY_LABELS[severity],
        }))}
      />
      {scenarios.map((scenario) => {
        const level = (scenario.levels ?? []).find((item) => item.severity === value);
        if (level === undefined) {
          return null;
        }
        return (
          <div key={scenario.code} className="flex flex-col gap-2">
            <p className="flex items-center text-sm text-text-muted">
              {scenario.name} : chocs ×{String(level.factor).replace(".", ",")} ·{" "}
              {level.supervisoryAnalogue}
              <CardHint title={`Niveau ${level.label}`} text={level.justification} />
            </p>
            <table className="w-full max-w-xl text-sm">
              <caption className="sr-only">
                Chocs de « {scenario.name} » au niveau {level.label}, année par année
              </caption>
              <thead>
                <tr className="text-left text-xs text-text-muted">
                  <th scope="col" className="py-1 font-normal">
                    Variable
                  </th>
                  {scenario.years.map((year) => (
                    <th key={year} scope="col" className="py-1 text-right font-normal">
                      {year}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {level.shocks.map((shock) => (
                  <tr key={shock.variable} className="border-t border-border">
                    <th scope="row" className="py-1.5 text-left font-normal text-text">
                      {shock.label}
                    </th>
                    {scenario.years.map((year, index) => (
                      <td key={year} className="py-1.5 text-right font-numeric text-text">
                        {shockValue(shock.variable, shock.values[index] ?? 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </fieldset>
  );
}
