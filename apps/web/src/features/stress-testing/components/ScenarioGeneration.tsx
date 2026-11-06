import { useState } from "react";

import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { RangeField } from "@/shared/ui/RangeField";
import { SelectField } from "@/shared/ui/SelectField";

import { useFollowedRiskJob } from "../hooks/useFollowedRiskJob";
import { useScenarioGeneration } from "../hooks/useScenarios";

const PERCENT = 100;

/** Laisser l'IA proposer un scénario : Monte Carlo, ou stress test inversé (ST-SCN-02). */
export function ScenarioGeneration({ banks }: { banks: BankSummaryResponse[] }) {
  const [bankCode, setBankCode] = useState(banks[0]?.code ?? "");
  const [threshold, setThreshold] = useState(10);
  const generation = useScenarioGeneration();
  const { job, cancel, isCancelling } = useFollowedRiskJob(generation.jobId, generation.refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const isBusy = generation.isStarting || isRunning;
  return (
    <Card
      title="Générer un scénario"
      description="Monte Carlo tire 2 000 années avec les corrélations historiques. Le test inversé cherche le choc le plus plausible qui amène la banque au seuil."
    >
      <div className="flex flex-col gap-4">
        <SelectField
          label="Banque"
          value={bankCode}
          onChange={(event) => {
            setBankCode(event.target.value);
          }}
          options={banks.map((bank) => ({ value: bank.code, label: bank.name }))}
        />
        <RangeField
          label="Seuil de solvabilité du test inversé"
          value={threshold}
          min={5}
          max={13}
          step={0.5}
          valueText={`${String(threshold).replace(".", ",")} %`}
          onChange={setThreshold}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => {
              generation.generate(bankCode, "MONTE_CARLO", null);
            }}
          >
            Générer par Monte Carlo
          </Button>
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => {
              generation.generate(bankCode, "REVERSE", threshold / PERCENT);
            }}
          >
            Lancer le test inversé
          </Button>
        </div>
        {generation.problem !== null && (
          <Notice tone="error" title="Génération refusée">
            {generation.problem.detail}
          </Notice>
        )}
        {job !== null && job.status !== "SUCCEEDED" && (
          <JobProgress
            title="Génération du scénario"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {job?.status === "SUCCEEDED" && (
          <Notice tone="success" title="Scénario généré">
            Il rejoint vos scénarios.
          </Notice>
        )}
      </div>
    </Card>
  );
}
