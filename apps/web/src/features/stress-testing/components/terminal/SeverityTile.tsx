import { BarChart3, TableProperties } from "lucide-react";
import { Popover } from "radix-ui";

import type { ScenarioResponse, Severity } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { CardHint } from "@/shared/ui/CardHint";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { SEVERITY_LABELS, SEVERITY_ORDER } from "../../utils/analyses";
import { ShockTrajectories } from "../ShockTrajectories";
import { factorText, levelFactor } from "../../utils/terminal";

/** Les segments de la jauge : un par niveau, de plus en plus chauds. */
const SEGMENT_TONES: Record<Severity, string> = {
  LOW: "bg-gain",
  MODERATE: "bg-warning",
  SEVERE: "bg-loss",
};

/**
 * « Sévérité » (EXT-216) : Faible, Modéré, Sévère, avec le facteur que le moteur applique aux chocs,
 * une jauge en trois segments (et le mot du niveau : jamais la couleur seule), et, dans une bulle,
 * les chocs de chaque scénario choisi année par année, tirés du moteur (EXT-169).
 */
export function SeverityTile({
  value,
  onChange,
  scenarios,
}: {
  value: Severity;
  onChange: (severity: Severity) => void;
  scenarios: ScenarioResponse[];
}) {
  const factor = levelFactor(scenarios, value);
  const reached = SEVERITY_ORDER.indexOf(value);
  return (
    <Card title="Sévérité" headingLevel={2} icon={<BarChart3 size={18} />} className="h-full">
      <div className="flex flex-col gap-2">
        <p className="text-h3 font-semibold text-text">
          {SEVERITY_LABELS[value]}
          {factor !== null && (
            <span className="ml-2 font-numeric text-base text-text-muted">
              {factorText(factor)}
            </span>
          )}
        </p>
        <div aria-hidden="true" className="grid grid-cols-3 gap-1">
          {SEVERITY_ORDER.map((severity, index) => (
            <span
              key={severity}
              className={classNames(
                "h-2 rounded-full",
                index <= reached ? SEGMENT_TONES[severity] : "bg-surface-2",
              )}
            />
          ))}
        </div>
        <SegmentedControl<Severity>
          size="compact"
          label="Niveau de sévérité"
          value={value}
          onChange={onChange}
          options={SEVERITY_ORDER.map((severity) => ({
            value: severity,
            label: SEVERITY_LABELS[severity],
          }))}
        />
        {scenarios.length > 0 && (
          <Popover.Root>
            <Popover.Trigger className="inline-flex min-h-8 items-center gap-1.5 self-start rounded-field text-sm text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent">
              <TableProperties size={14} aria-hidden="true" />
              Chocs année par année
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                side="bottom"
                align="start"
                sideOffset={6}
                collisionPadding={16}
                className="z-50 flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[min(36rem,calc(100vw-2rem))] flex-col gap-4 overflow-y-auto rounded-card border border-border bg-surface-1 p-4 text-sm text-text shadow-lg"
              >
                {scenarios.map((scenario) => {
                  const level = (scenario.levels ?? []).find((item) => item.severity === value);
                  if (level === undefined) {
                    return null;
                  }
                  return (
                    <div key={scenario.code} className="flex flex-col gap-2">
                      <p className="flex items-center text-sm text-text-muted">
                        {scenario.name} : chocs {factorText(level.factor)} ·{" "}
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
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
      </div>
    </Card>
  );
}
