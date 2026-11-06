import { useState } from "react";

import { useFollowedRiskJob } from "@/features/stress-testing/hooks/useFollowedRiskJob";
import type { PricingVariableResponse } from "@/shared/lib/api/generated/risk-lab";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { TogglePill } from "@/shared/ui/TogglePill";

const MIN_NAME_LENGTH = 3;

interface TrainingCardProps<Algorithm extends string> {
  title: string;
  description: string;
  nameLabel: string;
  submitLabel: string;
  doneTitle: string;
  algorithms: readonly { value: Algorithm; label: string }[];
  variables: PricingVariableResponse[];
  starting: {
    start: (data: { name: string; algorithm: Algorithm; variables: string[] }) => void;
    isStarting: boolean;
    problem: ProblemDetails | null;
    jobId: string | null;
    refresh: () => void;
  };
}

/** Choisir les variables et l'algorithme, puis entraîner (ACT-01, ACT-03). */
export function TrainingCard<Algorithm extends string>({
  title,
  description,
  nameLabel,
  submitLabel,
  doneTitle,
  algorithms,
  variables,
  starting,
}: TrainingCardProps<Algorithm>) {
  const [name, setName] = useState("");
  const [algorithm, setAlgorithm] = useState<Algorithm | undefined>(algorithms[0]?.value);
  const [chosen, setChosen] = useState(variables.map((variable) => variable.code));
  const { job, cancel, isCancelling } = useFollowedRiskJob(starting.jobId, starting.refresh);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const canStart =
    name.trim().length >= MIN_NAME_LENGTH &&
    chosen.length > 0 &&
    algorithm !== undefined &&
    !starting.isStarting &&
    !isRunning;
  return (
    <Card title={title} description={description}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (algorithm !== undefined) {
            starting.start({ name: name.trim(), algorithm, variables: chosen });
          }
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label={nameLabel}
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
            options={[...algorithms]}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-text">Variables retenues</legend>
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
            {starting.isStarting ? "Envoi…" : submitLabel}
          </Button>
        </div>
        {starting.problem !== null && (
          <Notice tone="error" title="Entraînement refusé">
            {starting.problem.detail}
          </Notice>
        )}
        {job !== null && job.status !== "SUCCEEDED" && (
          <JobProgress
            title={submitLabel}
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {job?.status === "SUCCEEDED" && <Notice tone="success" title={doneTitle} />}
      </form>
    </Card>
  );
}
