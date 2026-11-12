import { Bot, ChartSpline, ListChecks } from "lucide-react";
import { useState } from "react";

import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type {
  AgentAdviceResponse,
  ProjectionResponse,
  ScenarioAssetResponse,
  StrategyAdviceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useGameTools } from "../hooks/useGameTools";
import { STRATEGY_ACTION_LABELS } from "../utils/game-labels";

const PRICE_DIGITS = 2;
const Q_VALUE_DIGITS = 4;

function ToolHeading({ icon, children }: { icon: React.ReactNode; children: string }) {
  return (
    <h3 className="flex items-center gap-2 font-medium text-text">
      {icon}
      {children}
    </h3>
  );
}

function ProjectionsTable({ projections }: { projections: ProjectionResponse[] }) {
  return (
    <DataTable
      caption="Le cours dans cinq séances, selon chaque modèle"
      rows={projections}
      getRowId={(projection) => projection.code}
      emptyState={null}
      hasCardsOnPhone
      columns={[
        {
          key: "model",
          header: "Modèle",
          isSentence: true,
          render: (projection) => (
            <span className="flex flex-col gap-1">
              <span className="font-medium">{projection.label}</span>
              <span className="text-text-muted">{projection.explanation}</span>
            </span>
          ),
        },
        {
          key: "range",
          header: "Intervalle 90 %",
          isNumeric: true,
          render: (projection) =>
            projection.low === null || projection.high === null
              ? "—"
              : `${formatNumber(projection.low, PRICE_DIGITS)} à ${formatNumber(projection.high, PRICE_DIGITS)}`,
        },
        {
          key: "median",
          header: "Médiane",
          isNumeric: true,
          render: (projection) =>
            projection.median === null ? "—" : formatNumber(projection.median, PRICE_DIGITS),
        },
        {
          key: "loss",
          header: "Probabilité de baisse",
          isNumeric: true,
          render: (projection) =>
            projection.lossProbability === null ? "—" : formatRate(projection.lossProbability, 0),
        },
      ]}
    />
  );
}

function StrategiesList({ strategies }: { strategies: StrategyAdviceResponse[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {strategies.map((strategy) => (
        <li key={strategy.templateId} className="rounded-card border border-border p-3 text-sm">
          <p className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium text-text">{strategy.name}</span>
            <span className="font-medium">{STRATEGY_ACTION_LABELS[strategy.action]}</span>
          </p>
          <p className="mt-1 text-text-muted">{strategy.settings}</p>
          <p className="mt-1">{strategy.explanation}</p>
        </li>
      ))}
    </ul>
  );
}

function AgentAdvice({ agent }: { agent: AgentAdviceResponse }) {
  if (!agent.isApplicable || agent.shouldInvest === null) {
    return <p className="text-sm text-text-muted">{agent.explanation}</p>;
  }
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-base font-medium text-text">
        {agent.shouldInvest ? "Être investi" : "Rester en liquidités"}
      </p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-text-muted">Valeur attendue investi (Q)</dt>
          <dd className="font-numeric">
            {agent.valueInvested === null ? "—" : formatNumber(agent.valueInvested, Q_VALUE_DIGITS)}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Valeur attendue en liquidités (Q)</dt>
          <dd className="font-numeric">
            {agent.valueInCash === null ? "—" : formatNumber(agent.valueInCash, Q_VALUE_DIGITS)}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">L'agent, en moyenne</dt>
          <dd className="font-numeric">
            {agent.agentAverageReturn === null ? "—" : formatPercent(agent.agentAverageReturn)}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Rester investi, en moyenne</dt>
          <dd className="font-numeric">
            {agent.referenceAverageReturn === null
              ? "—"
              : formatPercent(agent.referenceAverageReturn)}
          </dd>
        </div>
      </dl>
      <p className="text-text-muted">{agent.explanation}</p>
    </div>
  );
}

/**
 * Les outils du joueur (EXT-39) : pour l'actif choisi, ce que projettent trois modèles, ce que
 * feraient les stratégies du module Stratégies et ce que choisit l'agent, à partir des seules
 * séances jouées. Les modèles et l'agent tirent des histoires synthétiques : étiquetés.
 */
export function PlayerToolsCard({
  gameRunId,
  assets,
  step,
}: {
  gameRunId: string;
  assets: ScenarioAssetResponse[];
  step: number;
}) {
  const [asset, setAsset] = useState(assets[0]?.code ?? "");
  const { tools, isLoading, isRefreshing, error, retry } = useGameTools(gameRunId, asset, step);
  return (
    <Card
      isContent
      title="Outils du joueur"
      description="Ce que disent les modèles, les stratégies et l'agent, à partir des seules séances jouées. Vos ordres restent les vôtres."
      actions={<DataBadge kind="synthetic" />}
    >
      <div className="flex flex-col gap-6" aria-busy={isRefreshing}>
        <SegmentedControl
          label="Actif étudié"
          value={asset}
          options={assets.map((item) => ({ value: item.code, label: item.name }))}
          onChange={setAsset}
        />
        {error !== null && tools === null && (
          <ErrorState message={toProblem(error).detail} onRetry={retry} />
        )}
        {isLoading && <Skeleton className="h-64 w-full" />}
        {tools !== null && (
          <>
            <section className="flex flex-col gap-3">
              <ToolHeading icon={<ChartSpline size={18} aria-hidden="true" />}>
                Modèles mathématiques
              </ToolHeading>
              <ProjectionsTable projections={tools.projections} />
            </section>
            <section className="flex flex-col gap-3">
              <ToolHeading icon={<ListChecks size={18} aria-hidden="true" />}>
                Stratégies du module Stratégies
              </ToolHeading>
              <StrategiesList strategies={tools.strategies} />
            </section>
            <section className="flex flex-col gap-3">
              <ToolHeading icon={<Bot size={18} aria-hidden="true" />}>
                Agent d'apprentissage par renforcement
              </ToolHeading>
              <AgentAdvice agent={tools.agent} />
            </section>
            <p className="text-sm text-text-muted">
              {tools.method} {tools.disclaimer}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}
