import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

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
import { useRunningStressJob, useStartStress } from "../hooks/useStressTests";
import { resultsPath } from "../utils/launch-steps";
import { SCENARIO_SOURCES } from "../utils/scenario-sources";
import { EuropeanBankPicker } from "./EuropeanBankPicker";
import { LaunchSteps } from "./LaunchSteps";
import { SeveritySelector } from "./SeveritySelector";

const DEFAULT_BANKS = ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"];
const MAX_COMBINED = 4;
// Le plus de banques qu'un test accepte (risk-lab, StressTestRequest)
const MAX_BANKS = 8;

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
  const [europeanCodes, setEuropeanCodes] = useState<string[]>([]);
  const chosenBanks = [...bankCodes, ...europeanCodes];
  const [scenarioCodes, setScenarioCodes] = useState(
    scenarios[0] === undefined ? [] : [scenarios[0].code],
  );
  const [severity, setSeverity] = useState<Severity>("MODERATE");
  const stress = useStartStress();
  // Un test lancé avant de quitter la page se suit à nouveau en revenant (EXT-175)
  const runningJobId = useRunningStressJob();
  const { job, cancel, isCancelling } = useFollowedRiskJob(
    stress.jobId ?? runningJobId,
    stress.refresh,
  );
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const navigate = useNavigate();
  const readyRunId = job?.status === "SUCCEEDED" ? job.resultId : null;
  useEffect(() => {
    // Prêt : l'utilisateur est emmené dans l'espace de résultats de ce test (EXT-176)
    if (readyRunId !== null) {
      void navigate(resultsPath(readyRunId));
    }
  }, [readyRunId, navigate]);
  const chosen = scenarios.filter((item) => scenarioCodes.includes(item.code));
  return (
    <Card title="Lancer un stress test">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          stress.start(chosenBanks, scenarioCodes, severity);
        }}
      >
        {/* Les trois origines d'un scénario (EXT-162), chacune avec sa phrase */}
        {SCENARIO_SOURCES.map((group) => {
          const items = scenarios.filter((item) =>
            (group.kinds as readonly string[]).includes(item.kind),
          );
          return items.length === 0 ? null : (
            <fieldset key={group.title} className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-text">{group.title}</legend>
              <p className="-mt-1 text-sm text-text-muted">{group.text}</p>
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
                    isPressed && chosenBanks.length < MAX_BANKS
                      ? [...bankCodes, bank.code]
                      : bankCodes.filter((code) => code !== bank.code),
                  );
                }}
              />
            ))}
          </div>
          {/* Les banques du stress test européen, stressables comme les autres (EXT-172) */}
          <EuropeanBankPicker
            values={europeanCodes}
            onChange={setEuropeanCodes}
            room={MAX_BANKS - bankCodes.length - europeanCodes.length}
          />
        </fieldset>
        <div>
          <Button
            type="submit"
            disabled={
              chosenBanks.length === 0 ||
              scenarioCodes.length === 0 ||
              stress.isStarting ||
              isRunning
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
      {isRunning && (
        <div className="mt-4 flex flex-col gap-3">
          <LaunchSteps progress={job.progress} status={job.status} message={job.message} />
          <div>
            <Button variant="secondary" size="sm" onClick={cancel} disabled={isCancelling}>
              {isCancelling ? "Annulation…" : "Annuler le test"}
            </Button>
          </div>
        </div>
      )}
      {job !== null && (job.status === "FAILED" || job.status === "CANCELLED") && (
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
