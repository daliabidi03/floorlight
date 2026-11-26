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
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";
import { WorkspaceSection } from "@/shared/ui/WorkspaceSection";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { QuietCardsContext } from "@/shared/lib/surface";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { useAgentRun, useAgentRuns, useStartAgentTraining } from "../hooks/useAgentRuns";
import { AGENT_METHODS } from "../utils/agent-methods";
import { AgentGuide } from "./AgentGuide";
import { AgentMethodCard } from "./AgentMethodCard";
import { AgentModelFacts } from "./AgentModelCard";
import { AgentRunsNav } from "./AgentRunsNav";

// Le résultat d'un entraînement à la demande (EXT-233) : il n'arrive qu'avec l'entraînement, lu
// après le premier affichage ; ses graphiques ne retardent plus celui-ci (Lighthouse téléphone)
const AgentRunResult = lazy(async () => ({
  default: (await import("./AgentRunResult")).AgentRunResult,
}));
const AgentRunSources = lazy(async () => ({
  default: (await import("./AgentRunResult")).AgentRunSources,
}));

/** Dès 1 024 px, la fiche du modèle est à gauche ; plus étroit, après l'analyse du modèle. */
const WIDE_QUERY = "(min-width: 1024px)";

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
  const [params] = useSearchParams();
  const isWide = useMediaQuery(WIDE_QUERY);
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
        {/* L'espace de travail (EXT-233, EXT-236 ; composition de l'image 2, EXT-236-R2) : à gauche,
            la configuration du modèle et les entraînements précédents, collants (26 %) ; au centre
            (47 %), la performance comparée (verdict, règle du régime, courbe, barres, mesures), le
            cours et le comportement selon le marché ; à droite (27 %), l'analyse du modèle (fiche,
            explicabilité, limites) ; dessous, la provenance, puis le journal et l'explication de la
            décision choisie. */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start xl:grid-cols-[minmax(0,26fr)_minmax(0,47fr)_minmax(0,27fr)]">
          {/* Le formulaire reste en tête sur téléphone : l'entraînement n'est lu qu'après le premier
              affichage, et le déplacer à son arrivée faisait sauter toute la page (CLS 0,338) */}
          <div
            id="entrainer-l-agent"
            className="flex min-w-0 scroll-mt-4 flex-col gap-6 lg:col-span-5 xl:col-span-1"
          >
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
                  <span className="text-sm font-semibold text-text">Agent {algorithm}</span>
                  <span className="text-xs text-text-muted">Apprentissage par renforcement</span>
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
            {list.runs !== null && list.runs.length > 0 && (
              <AgentRunsNav runs={list.runs} chosenId={chosen} />
            )}
            {/* La fiche du modèle à gauche, sous ses entraînements (critique du 24/11/2026 : la
                colonne de droite fixait seule la hauteur de la rangée), sur un écran large */}
            {run !== null && isWide && <AgentModelFacts run={run} />}
            {/* Un entraînement rouvert par son adresse reste lisible quand la liste ne répond pas */}
            {run !== null && list.problem !== null && (
              <ErrorState
                message={list.problem.detail}
                correlationId={list.problem.correlationId}
                onRetry={list.retry}
              />
            )}
          </div>
          {run !== null ? (
            <Suspense
              fallback={
                <div className="min-w-0 lg:col-span-7 xl:col-span-2">
                  <Skeleton className="h-96 w-full" />
                </div>
              }
            >
              {/* Sur un écran étroit, la fiche suit l'analyse : le verdict passe avant elle */}
              <AgentRunResult key={run.id} run={run} hasModelFacts={!isWide} />
            </Suspense>
          ) : (
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 xl:col-span-2">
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
            </div>
          )}
        </div>
        {/* Le guide de l'agent, en complément, sous l'espace de travail (EXT-236) */}
        <WorkspaceSection
          title="Pour aller plus loin"
          subtitle="Ce qu'est l'agent, comment il apprend et décide."
        >
          <AgentGuide />
          {run !== null && (
            <Suspense fallback={null}>
              <AgentRunSources run={run} />
            </Suspense>
          )}
        </WorkspaceSection>
      </div>
    </QuietCardsContext>
  );
}
