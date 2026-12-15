import { Bot } from "lucide-react";
import { lazy, Suspense, useState } from "react";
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
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";
import { QuietCardsContext } from "@/shared/lib/surface";

import { useAgentRun, useAgentRuns, useStartAgentTraining } from "../hooks/useAgentRuns";
import { AGENT_METHODS } from "../utils/agent-methods";
import { AgentGuide } from "./AgentGuide";
import { AgentMethodCard } from "./AgentMethodCard";
import { AgentRunStates } from "./AgentRunStates";
import { AgentRunsNav } from "./AgentRunsNav";

// Le résultat d'un entraînement à la demande (EXT-233) : il n'arrive qu'avec l'entraînement, lu
// après le premier affichage ; ses graphiques ne retardent plus celui-ci (Lighthouse téléphone)
const AgentRunSummary = lazy(async () => ({
  default: (await import("./AgentRunResult")).AgentRunSummary,
}));
const AgentRunDecisions = lazy(async () => ({
  default: (await import("./AgentRunResult")).AgentRunDecisions,
}));
const AgentRunSources = lazy(async () => ({
  default: (await import("./AgentRunResult")).AgentRunSources,
}));

/** Les trois onglets de la page (EXT-243, A.2 n° 7), dans l'adresse (`?onglet=`). */
const TAB_PARAMETER = "onglet";
const CONFIGURATION_TAB = "configuration";
const RUNS_TAB = "entrainements";
const DECISIONS_TAB = "decisions";
const TABS: string[] = [CONFIGURATION_TAB, RUNS_TAB, DECISIONS_TAB];

const ALGORITHMS: { value: AgentAlgorithm; label: string }[] = (
  Object.keys(AGENT_METHODS) as AgentAlgorithm[]
).map((value) => ({ value, label: value }));

/**
 * L'agent de trading (IA-AGT-01 à 04) : il apprend sur le passé d'un instrument, puis décide seul
 * sur une année qu'il n'a jamais vue. Le dernier entraînement s'affiche ; `?run=` en rouvre un autre,
 * depuis la liste des entraînements de la page (EXT-233) ou depuis « Mes analyses ».
 */
export function AiAgentPage() {
  const [symbol, setSymbol] = useState("KO");
  const [algorithm, setAlgorithm] = useState<AgentAlgorithm>("PPO");
  const [params, setParams] = useSearchParams();
  const training = useStartAgentTraining();
  const { job, cancel, isCancelling } = useFollowedAiJob(training.jobId, training.refresh);
  const list = useAgentRuns();
  const chosen = params.get("run") ?? list.runs?.[0]?.id ?? null;
  const { run, isLoading, problem, retry } = useAgentRun(chosen);
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  const { range } = useHistoryRange(symbol);
  // Un entraînement à montrer : ses résultats d'abord ; sinon, la configuration pour en lancer un
  const requestedTab = params.get(TAB_PARAMETER);
  const tab =
    requestedTab !== null && TABS.includes(requestedTab)
      ? requestedTab
      : chosen === null
        ? CONFIGURATION_TAB
        : RUNS_TAB;
  const selectTab = (next: string) => {
    setParams(
      (current) => {
        const search = new URLSearchParams(current);
        search.set(TAB_PARAMETER, next);
        return search;
      },
      { replace: true },
    );
  };
  const shortfall =
    range === null ? null : historyShortfall(range, AGENT_MIN_SESSIONS, "entraîner l'agent");
  return (
    <QuietCardsContext value={true}>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <WorkspaceHeader
            trail={[{ label: "Intelligence Lab" }, { label: "Agent IA" }]}
            icon={<Bot size={22} />}
            isCompact
            title="Agent de trading IA"
            purpose="Entraînez et évaluez un agent de trading sur des données historiques."
            badges={<DataBadge kind="simulated-execution" />}
          />
          {/* Ce que l'agent est, et n'est pas, dit dès l'en-tête (§ 5.A de la demande) */}
          <p className="flex w-full max-w-none flex-wrap items-center gap-x-2 gap-y-1 rounded-field border border-border bg-surface-1 px-4 py-2.5 text-sm text-text-muted">
            <span className="font-medium text-text">
              Simulation : capital virtuel, aucune exécution réelle.
            </span>
            <span>Aide à la décision et à l'analyse — ne constitue pas un ordre de trading.</span>
          </p>
        </div>
        {/* Les trois onglets et leur contenu : l'objet principal (EXT-243, partie C) */}
        <div className="min-w-0" data-primary>
          <Tabs
            label="Agent IA"
            value={tab}
            onValueChange={selectTab}
            items={[
              {
                value: CONFIGURATION_TAB,
                label: "Configuration",
                content: (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
                    {/* Le formulaire en tête sur téléphone : rien ne le déplace à l'arrivée d'un entraînement */}
                    <div id="entrainer-l-agent" className="flex min-w-0 scroll-mt-4 flex-col gap-6">
                      <Card isPanel title="Configuration du modèle" headingLevel={2}>
                        {/* L'identité du modèle configuré, en tête (image 2) */}
                        <div className="mb-4 flex items-center gap-3 rounded-field border border-border bg-surface-2 px-3 py-2.5">
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-field bg-ai/15 text-ai-text"
                          >
                            <Bot size={18} />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm font-semibold text-text">
                              Agent {algorithm}
                            </span>
                            <span className="text-xs text-text-muted">
                              Apprentissage par renforcement
                            </span>
                          </span>
                        </div>
                        <form
                          className="flex flex-col gap-4"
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
                            className="w-full"
                          />
                          {/* L'action juste sous ses réglages, dans le premier écran ; l'explication de la
                              méthode ensuite (EXT-241, partie D) */}
                          <Button
                            type="submit"
                            className="w-full justify-center"
                            disabled={training.isStarting || isRunning || shortfall !== null}
                          >
                            {training.isStarting ? "Envoi…" : "Entraîner"}
                          </Button>
                          <AgentMethodCard algorithm={algorithm} />
                        </form>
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
                    </div>
                    <div className="flex min-w-0 flex-col gap-6">
                      {/* Une liste en panne se dit aussi ici : la page s'ouvre sur cet onglet sans entraînement */}
                      {list.problem !== null && (
                        <ErrorState
                          message={list.problem.detail}
                          correlationId={list.problem.correlationId}
                          onRetry={list.retry}
                        />
                      )}
                      <AgentGuide />
                    </div>
                  </div>
                ),
              },
              {
                value: RUNS_TAB,
                label: "Entraînements",
                content: (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-start">
                    {list.runs !== null && list.runs.length > 0 && (
                      <AgentRunsNav runs={list.runs} chosenId={chosen} />
                    )}
                    <div className="min-w-0">
                      {run !== null ? (
                        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
                          <AgentRunSummary key={run.id} run={run} />
                          <div className="mt-6">
                            <AgentRunSources run={run} />
                          </div>
                        </Suspense>
                      ) : (
                        <AgentRunStates
                          isLoading={list.isLoading || isLoading}
                          problem={list.problem ?? problem}
                          onRetry={list.problem === null ? retry : list.retry}
                          isEmpty={list.runs?.length === 0 && chosen === null}
                        />
                      )}
                    </div>
                  </div>
                ),
              },
              {
                value: DECISIONS_TAB,
                label: "Décisions expliquées",
                content:
                  run !== null ? (
                    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
                      <AgentRunDecisions key={run.id} run={run} />
                    </Suspense>
                  ) : (
                    <AgentRunStates
                      isLoading={list.isLoading || isLoading}
                      problem={list.problem ?? problem}
                      onRetry={list.problem === null ? retry : list.retry}
                      isEmpty={list.runs?.length === 0 && chosen === null}
                    />
                  ),
              },
            ]}
          />
        </div>
      </div>
    </QuietCardsContext>
  );
}
