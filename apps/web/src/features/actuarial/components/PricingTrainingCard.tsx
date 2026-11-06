import { useState } from "react";

import type { Algorithm, PricingVariableResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { TogglePill } from "@/shared/ui/TogglePill";

import { useFollowedRiskJob } from "@/features/stress-testing/hooks/useFollowedRiskJob";

import { useStartPricing } from "../hooks/usePricing";
import { ALGORITHM_OPTIONS } from "../utils/pricing-text";

const MIN_NAME_LENGTH = 3;

/** Choisir les variables et l'algorithme, puis entraîner (ACT-01). */
export function PricingTrainingCard({ variables }: { variables: PricingVariableResponse[] }) {
  const [name, setName] = useState("");
  const [algorithm, setAlgorithm] = useState<Algorithm>("GLM");
  const [chosen, setChosen] = useState(variables.map((variable) => variable.code));
  const starting = useStartPricing();
  const { job, cancel, isCancelling } = useFollowedRiskJob(starting.jobId, starting.refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const canStart =
    name.trim().length >= MIN_NAME_LENGTH &&
    chosen.length > 0 &&
    !starting.isStarting &&
    !isRunning;
  return (
    <Card
      title="Entraîner un tarif"
      description="Appris sur 80 % des contrats, jugé sur les 20 % mis de côté, face à une prime unique."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          starting.start({ name: name.trim(), algorithm, variables: chosen });
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Nom du tarif"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <SelectField
            label="Algorithme"
            value={algorithm}
            onChange={(event) => {
              setAlgorithm(event.target.value as Algorithm);
            }}
            options={[...ALGORITHM_OPTIONS]}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text">Variables du tarif</legend>
          <div className="flex flex-wrap gap-2">
            {variables.map((variable) => (
              <TogglePill
                key={variable.code}
                label={variable.label}
                isPressed={chosen.includes(variable.code)}
                onChange={(isPressed) => {
                  setChosen(
                    isPressed
                      ? [...chosen, variable.code]
                      : chosen.filter((code) => code !== variable.code),
                  );
                }}
              />
            ))}
          </div>
        </fieldset>
        <div>
          <Button type="submit" disabled={!canStart}>
            {starting.isStarting ? "Envoi…" : "Entraîner le tarif"}
          </Button>
        </div>
        {starting.problem !== null && (
          <Notice tone="error" title="Entraînement refusé">
            {starting.problem.detail}
          </Notice>
        )}
        {job !== null && job.status !== "SUCCEEDED" && (
          <JobProgress
            title="Entraînement du tarif"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {job?.status === "SUCCEEDED" && <Notice tone="success" title="Tarif entraîné" />}
      </form>
    </Card>
  );
}
