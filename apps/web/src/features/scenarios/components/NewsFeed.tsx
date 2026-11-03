import { Newspaper } from "lucide-react";

import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";

import { liquidityText } from "../utils/scenario-text";

/**
 * Ce que l'élève sait : la situation de départ, puis la nouvelle de chaque phase commencée, la plus
 * récente en haut. Rien des phases à venir (ADR-025 D3).
 */
export function NewsFeed({ run }: { run: ScenarioRunResponse }) {
  const phases = [...run.phases].reverse();
  return (
    <Card title="Les nouvelles" headingLevel={2}>
      <ol
        className="flex flex-col gap-4"
        aria-label="Nouvelles de la partie, la plus récente en haut"
      >
        {phases.map((phase) => (
          <li key={phase.firstSession} className="flex gap-3">
            <Newspaper size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
            <div className="flex flex-col gap-1 text-sm">
              <p className="font-medium">
                Séance {phase.firstSession} : {phase.title}
              </p>
              <p>{phase.headline}</p>
              {phase.liquidityFactor > 1 && (
                <p className="text-text-muted">
                  Liquidité : {liquidityText(phase.liquidityFactor)}.
                </p>
              )}
            </div>
          </li>
        ))}
        <li className="flex gap-3">
          <Newspaper size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" />
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">Au départ</p>
            <p>{run.scenario.context}</p>
          </div>
        </li>
      </ol>
    </Card>
  );
}
