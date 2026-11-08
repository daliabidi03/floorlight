import { FastForward, StepForward } from "lucide-react";

import { type CurrencyCode, formatMoney } from "@/shared/i18n/format";
import type { ScenarioRunResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { KpiCard } from "@/shared/ui/KpiCard";

import { progressText } from "../utils/scenario-text";

const FIVE_SESSIONS = 5;

interface RunStatusCardProps {
  run: ScenarioRunResponse;
  isMoving: boolean;
  onAdvance: (sessions: number) => void;
}

/** Où en est la partie : la séance, la valeur et celle de l'investisseur passif ; avancer. */
export function RunStatusCard({ run, isMoving, onAdvance }: RunStatusCardProps) {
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
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              onAdvance(1);
            }}
            disabled={isMoving}
            icon={<StepForward size={16} aria-hidden="true" />}
          >
            Jouer la séance suivante
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              onAdvance(FIVE_SESSIONS);
            }}
            disabled={isMoving}
            icon={<FastForward size={16} aria-hidden="true" />}
          >
            Jouer 5 séances
          </Button>
          <p className="text-sm text-text-muted">
            Vos ordres en attente s&apos;exécutent à l&apos;ouverture de la séance suivante.
          </p>
        </div>
      )}
    </Card>
  );
}
