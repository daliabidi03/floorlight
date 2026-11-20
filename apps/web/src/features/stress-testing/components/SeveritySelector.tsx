import type { ScenarioResponse, Severity } from "@/shared/lib/api/generated/risk-lab";
import { CardHint } from "@/shared/ui/CardHint";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { SEVERITY_LABELS, SEVERITY_ORDER } from "../utils/analyses";
import { ShockTrajectories } from "./ShockTrajectories";

/**
 * Le niveau de sévérité (EXT-135) : Faible, Modéré, Sévère. Sous le choix, les chocs de chaque
 * scénario choisi à ce niveau, en trajectoires année par année (EXT-169), et pourquoi ce facteur
 * (derrière ⓘ).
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
            <ShockTrajectories
              label={`Chocs de « ${scenario.name} » au niveau ${level.label}, année par année`}
              shocks={level.shocks}
              years={scenario.years}
              derived={scenario.derivedVariables}
            />
          </div>
        );
      })}
    </fieldset>
  );
}
