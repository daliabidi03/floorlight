import { type CurrencyCode, formatMoney } from "@/shared/i18n/format";
import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { KpiCard } from "@/shared/ui/KpiCard";

import { progressText } from "../utils/scenario-text";
import { TimeControls } from "./TimeControls";

interface RunStatusCardProps {
  run: ScenarioRunResponse;
  isMoving: boolean;
  /** Un coup a été refusé : la lecture s'arrête. */
  hasProblem?: boolean;
  onAdvance: (sessions: number) => void;
  /** Le rythme de la durée choisie dans la Salle des jeux (EXT-153). */
  chosenSeconds?: number | null;
}

/** Où en est la partie : la séance, la valeur et celle de l'investisseur passif ; le temps. */
export function RunStatusCard({
  run,
  isMoving,
  hasProblem = false,
  onAdvance,
  chosenSeconds = null,
}: RunStatusCardProps) {
  const currency = run.scenario.currency as CurrencyCode;
  const last = run.sessions.at(-1);
  const isFinished = run.status === "FINISHED";
  return (
    <Card title={progressText(run)} headingLevel={2}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Votre portefeuille"
          value={formatMoney(run.value, currency)}
          change={run.returnSinceStart}
          period="depuis le départ"
        />
        <KpiCard
          label="L'investisseur passif"
          value={last === undefined ? "—" : formatMoney(last.referenceValue, currency)}
          change={run.referenceReturnSinceStart}
          period="depuis le départ"
        />
        <KpiCard label="Liquidités" value={formatMoney(run.cash, currency)} />
      </div>
      {!isFinished && (
        <div className="mt-4">
          <TimeControls
            run={run}
            isMoving={isMoving}
            hasProblem={hasProblem}
            onAdvance={onAdvance}
            chosenSeconds={chosenSeconds}
          />
        </div>
      )}
    </Card>
  );
}
