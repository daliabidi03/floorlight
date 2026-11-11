import { useState } from "react";
import { useSearchParams } from "react-router";

import { useFollowedAiJob } from "@/features/admin/hooks/useFollowedAiJob";
import { InstrumentChoice } from "@/features/strategies/components/InstrumentChoice";
import { useHistoryRange } from "@/features/strategies/hooks/useHistoryRange";
import {
  AGENT_MIN_SESSIONS,
  historyShortfall,
} from "@/features/strategies/utils/instrument-filter";
import type { AgentAlgorithm } from "@/shared/lib/api/generated/ai-service";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useAgentRun, useAgentRuns, useStartAgentTraining } from "../hooks/useAgentRuns";
import { AGENT_METHODS } from "../utils/agent-methods";
import { AgentGuide } from "./AgentGuide";
import { AgentMethodCard } from "./AgentMethodCard";
import { AgentRunResult } from "./AgentRunResult";

const ALGORITHMS: { value: AgentAlgorithm; label: string }[] = (
  Object.keys(AGENT_METHODS) as AgentAlgorithm[]
).map((value) => ({ value, label: AGENT_METHODS[value].label }));

/**
 * L'agent de trading (IA-AGT-01 à 04) : il apprend sur le passé d'un instrument, puis décide seul
 * sur une année qu'il n'a jamais vue. Le dernier entraînement s'affiche ; `?run=` en rouvre un autre
 * depuis « Mes analyses ».
 */
export function AiAgentPage() {
  const [symbol, setSymbol] = useState("KO");
  const [algorithm, setAlgorithm] = useState<AgentAlgorithm>("PPO");
  const [params] = useSearchParams();
  const training = useStartAgentTraining();
  const { job, cancel, isCancelling } = useFollowedAiJob(training.jobId, training.refresh);
  const list = useAgentRuns();
  const chosen = params.get("run") ?? list.runs?.[0]?.id ?? null;
  const { run, isLoading, problem, retry } = useAgentRun(chosen);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const { range } = useHistoryRange(symbol);
  const shortfall =
    range === null ? null : historyShortfall(range, AGENT_MIN_SESSIONS, "entraîner l'agent");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Agent de trading IA" badges={<DataBadge kind="simulated" />} />
      <AgentGuide />
      <Card title="Entraîner l'agent">
        <form
          className="flex flex-wrap items-end gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            training.start(symbol, algorithm);
          }}
        >
          <InstrumentChoice
            symbol={symbol}
            onChoose={setSymbol}
            searchTitle="Choisir l'instrument de l'agent"
            warning={shortfall}
          />
          <SelectField
            label="Méthode d'apprentissage"
            value={algorithm}
            onChange={(event) => {
              setAlgorithm(event.target.value as AgentAlgorithm);
            }}
            options={ALGORITHMS}
          />
          <Button type="submit" disabled={training.isStarting || isRunning || shortfall !== null}>
            {training.isStarting ? "Envoi…" : "Entraîner"}
          </Button>
        </form>
        <div className="mt-4">
          <AgentMethodCard algorithm={algorithm} />
        </div>
        {training.problem !== null && (
          <div className="mt-4">
            <Notice tone="error" title="Entraînement refusé">
              {training.problem.detail}
            </Notice>
          </div>
        )}
        {job !== null && job.status !== "SUCCEEDED" && (
          <div className="mt-4">
            <JobProgress
              title="Entraînement de l'agent"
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
      {(list.isLoading || isLoading) && <Skeleton className="h-96 w-full" />}
      {(list.problem ?? problem) !== null && (
        <ErrorState
          message={(list.problem ?? problem)?.detail ?? ""}
          correlationId={(list.problem ?? problem)?.correlationId}
          onRetry={list.problem === null ? retry : list.retry}
        />
      )}
      {list.runs?.length === 0 && chosen === null && (
        <EmptyState
          title="Pas encore d'entraînement"
          description="Choisissez un instrument : l'agent apprend en une minute environ."
        />
      )}
      {run !== null && <AgentRunResult key={run.id} run={run} />}
    </div>
  );
}
