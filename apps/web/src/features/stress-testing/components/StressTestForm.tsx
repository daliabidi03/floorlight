import { useState } from "react";

import type { BankSummaryResponse, ScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useFollowedRiskJob } from "../hooks/useFollowedRiskJob";
import { useStartStress } from "../hooks/useStressTests";

const DEFAULT_BANKS = ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"];

/** Choisir les banques et le scénario, lancer le stress test (ST-00). */
export function StressTestForm({
  banks,
  scenarios,
}: {
  banks: BankSummaryResponse[];
  scenarios: ScenarioResponse[];
}) {
  const [bankCodes, setBankCodes] = useState(DEFAULT_BANKS);
  const [scenarioCode, setScenarioCode] = useState(scenarios[0]?.code ?? "");
  const stress = useStartStress();
  const { job, cancel, isCancelling } = useFollowedRiskJob(stress.jobId, stress.refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const scenario = scenarios.find((item) => item.code === scenarioCode);
  return (
    <Card title="Lancer un stress test">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          stress.start(bankCodes, scenarioCode);
        }}
      >
        <SelectField
          label="Scénario"
          value={scenarioCode}
          onChange={(event) => {
            setScenarioCode(event.target.value);
          }}
          options={scenarios.map((item) => ({ value: item.code, label: item.name }))}
        />
        {scenario !== undefined && (
          <p className="text-sm text-text-muted">{scenario.description}</p>
        )}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text">Banques à tester</legend>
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
          <Button type="submit" disabled={bankCodes.length === 0 || stress.isStarting || isRunning}>
            {stress.isStarting ? "Envoi…" : "Lancer le stress test"}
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
