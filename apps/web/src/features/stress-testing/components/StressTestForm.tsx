import { useState } from "react";

import type {
  BankSummaryResponse,
  ScenarioResponse,
  Severity,
} from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useFollowedRiskJob } from "../hooks/useFollowedRiskJob";
import { useStartStress } from "../hooks/useStressTests";
import { SeveritySelector } from "./SeveritySelector";

const DEFAULT_BANKS = ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"];
const MAX_COMBINED = 4;
const SCENARIO_GROUPS = [
  { title: "Scénarios types", kinds: ["PREDEFINED"] },
  { title: "Crises rejouées", kinds: ["HISTORICAL"] },
  // Publiés par l'administration (Scénarios et seuils, EXT-71) : ni un modèle, ni le mien
  { title: "Publiés pour tous", kinds: ["SHARED"] },
  { title: "Mes scénarios", kinds: ["CUSTOM", "MONTE_CARLO", "REVERSE"] },
];

/** Choisir les banques et le scénario, lancer le stress test (ST-00). */
export function StressTestForm({
  banks,
  scenarios,
  onReloadBanks,
}: {
  banks: BankSummaryResponse[];
  scenarios: ScenarioResponse[];
  /** Relire le panel de banques, quand il est arrivé vide. */
  onReloadBanks: () => void;
}) {
  const [bankCodes, setBankCodes] = useState(DEFAULT_BANKS);
  const [scenarioCodes, setScenarioCodes] = useState(
    scenarios[0] === undefined ? [] : [scenarios[0].code],
  );
  const [severity, setSeverity] = useState<Severity>("MODERATE");
  const stress = useStartStress();
  const { job, cancel, isCancelling } = useFollowedRiskJob(stress.jobId, stress.refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const chosen = scenarios.filter((item) => scenarioCodes.includes(item.code));
  return (
    <Card title="Lancer un stress test">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          stress.start(bankCodes, scenarioCodes, severity);
        }}
      >
        {SCENARIO_GROUPS.map((group) => {
          const items = scenarios.filter((item) => group.kinds.includes(item.kind));
          return items.length === 0 ? null : (
            <fieldset key={group.title} className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-text">{group.title}</legend>
              <div className="flex flex-wrap gap-2">
                {items.map((item) => (
                  <TogglePill
                    key={item.code}
                    label={item.name}
                    isPressed={scenarioCodes.includes(item.code)}
                    onChange={(isPressed) => {
                      setScenarioCodes(
                        isPressed
                          ? [...scenarioCodes, item.code].slice(-MAX_COMBINED)
                          : scenarioCodes.filter((code) => code !== item.code),
                      );
                    }}
                  />
                ))}
              </div>
            </fieldset>
          );
        })}
        <p className="text-sm text-text-muted">
          {chosen.length > 1
            ? `${String(chosen.length)} scénarios combinés : leurs chocs s'additionnent.`
            : (chosen[0]?.description ?? "Choisissez au moins un scénario.")}
        </p>
        <SeveritySelector value={severity} onChange={setSeverity} scenarios={chosen} />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text">Banques à tester</legend>
          {banks.length === 0 && (
            // Jamais une liste vide sans explication (lot 9, critique à 768 px)
            <div className="flex flex-wrap items-center gap-3 text-sm text-text-muted">
              <p>Aucune banque disponible pour l'instant : le panel arrive avec la plateforme.</p>
              <Button variant="secondary" size="sm" onClick={onReloadBanks}>
                Réessayer
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {banks.map((bank) => (
              <TogglePill
                key={bank.code}
                label={bank.name}
                isPressed={bankCodes.includes(bank.code)}
                onChange={(isPressed) => {
                  setBankCodes(
                    isPressed
                      ? [...bankCodes, bank.code]
                      : bankCodes.filter((code) => code !== bank.code),
                  );
                }}
              />
            ))}
          </div>
        </fieldset>
        <div>
          <Button
            type="submit"
            disabled={
              bankCodes.length === 0 || scenarioCodes.length === 0 || stress.isStarting || isRunning
            }
          >
            {stress.isStarting ? "Envoi…" : "Lancer le test"}
          </Button>
        </div>
      </form>
      {stress.problem !== null && (
        <div className="mt-4">
          <Notice tone="error" title="Stress test refusé">
            {stress.problem.detail}
          </Notice>
        </div>
      )}
      {job !== null && job.status !== "SUCCEEDED" && (
        <div className="mt-4">
          <JobProgress
            title="Stress test"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        </div>
      )}
    </Card>
  );
}
