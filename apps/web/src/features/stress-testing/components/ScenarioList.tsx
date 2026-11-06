import { Trash2 } from "lucide-react";

import type { ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";

import { useScenarioChanges } from "../hooks/useScenarios";

const KIND_LABELS: Record<string, string> = {
  CUSTOM: "Composé",
  MONTE_CARLO: "Monte Carlo",
  REVERSE: "Test inversé",
};

/** Mes scénarios : composés ou générés, chacun retirable. */
export function ScenarioList({ scenarios }: { scenarios: ScenarioResponse[] }) {
  const { remove } = useScenarioChanges();
  return (
    <Card title="Mes scénarios">
      {scenarios.length === 0 ? (
        <EmptyState
          title="Aucun scénario"
          isCompact
          description="Composez-en un, ou laissez l'IA en générer un."
        />
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--hairline)]">
          {scenarios.map((scenario) => (
            <li key={scenario.code} className="flex items-center justify-between gap-4 py-3">
              <span className="flex flex-col gap-0.5">
                <span className="font-medium text-text">{scenario.name}</span>
                <span className="text-sm text-text-muted">
                  {KIND_LABELS[scenario.kind] ?? scenario.kind}
                  {scenario.description === "" ? "" : ` : ${scenario.description}`}
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Retirer ${scenario.name}`}
                icon={<Trash2 size={16} aria-hidden="true" />}
                onClick={() => {
                  remove(scenario.code);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
