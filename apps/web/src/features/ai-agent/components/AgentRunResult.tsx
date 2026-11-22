import { axisMonth } from "@/features/strategies/utils/backtest-format";
import {
  formatDate,
  formatDayWithWeekday,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { QuietCardsContext } from "@/shared/lib/surface";
import { Card } from "@/shared/ui/Card";
import { CardHint } from "@/shared/ui/CardHint";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { StatusPill } from "@/shared/ui/StatusPill";

import { beatsReferences, comparisonTakeaway, sessionsText } from "../utils/agent-text";
import { AgentDecisionsChartCard } from "./AgentDecisionsChartCard";
import { AgentModelCard } from "./AgentModelCard";
import { AgentScoreboard } from "./AgentScoreboard";
import { DecisionJournal } from "./DecisionJournal";

const START_VALUE = 100;

function curve(values: number[]): number[] {
  return values.map((value) => value * START_VALUE);
}

/**
 * Le résumé d'un entraînement (EXT-233, haut de la colonne centrale) : le régime du marché et la
 * stratégie que l'agent en tire, son verdict face aux références, puis l'avertissement.
 */
export function AgentRunSummary({ run }: { run: AgentRunResponse }) {
  return (
    <section aria-labelledby="strategie-proposee" className="glass-pane flex flex-col gap-2 p-6">
      <h2 id="strategie-proposee" className="flex flex-wrap items-center gap-2 text-lg">
        {run.currentRegimeLabel ?? "Régime inconnu"} sur {run.symbol}
        <InfoBubble code="market-regime" label="Régime de marché" />
        <DataBadge kind={run.isSynthetic ? "synthetic" : "historical"} />
      </h2>
      <p className="max-w-2xl text-text">{run.proposedStrategy}</p>
      {/* Le verdict face aux références, dit en mots (EXT-233) : jamais caché derrière ⓘ */}
      <p className="flex flex-wrap items-center gap-2 text-sm">
        {beatsReferences(run.comparison) ? (
          <StatusPill tone="neutral">Bat ses références sur le test</StatusPill>
        ) : (
          <StatusPill tone="warning">Ne bat pas sa référence sur le test</StatusPill>
        )}
        <span className="text-text-muted">Aide à la décision, pas un ordre.</span>
      </p>
      <p role="note" className="text-sm text-text-muted">
        {run.disclaimer}
      </p>
    </section>
  );
}

/**
 * L'agent face à ses références, sur une période qu'il n'a jamais vue (IA-AGT-03) : courbes sur 100
 * au départ et tableau des mesures. Sa description reste écrite : elle dit que la période est
 * nouvelle pour l'agent, ce qui donne son sens à la comparaison.
 */
export function AgentComparisonCard({ run }: { run: AgentRunResponse }) {
  const period = `du ${formatDate(run.testFirstDay)} au ${formatDate(run.testLastDay)}`;
  return (
    <QuietCardsContext value={false}>
      <ChartCard
        title="L'agent face à ses références"
        subtitle={`Sur 100 au départ, ${period}, une période qu'il n'a jamais vue`}
        takeaway={comparisonTakeaway(run.comparison) ?? undefined}
        isDataOpen
        dataTable={
          <DataTable
            caption="L'agent face à ses références"
            rows={run.comparison}
            getRowId={(line) => line.code}
            hasCardsOnPhone
            csvFileName={`agent-${run.symbol}-${run.algorithm}-comparaison.csv`}
            emptyState={
              <EmptyState title="Aucune mesure" isCompact description="Relancez l'agent." />
            }
            columns={[
              { key: "label", header: "Stratégie", render: (line) => line.label },
              {
                key: "return",
                header: "Rendement",
                isNumeric: true,
                render: (line) => formatPercent(line.totalReturn),
              },
              {
                key: "volatility",
                header: "Volatilité annuelle",
                isNumeric: true,
                render: (line) => formatRate(line.annualVolatility, 1),
              },
              {
                key: "sharpe",
                header: "Sharpe",
                glossaryCode: "sharpe-ratio",
                isNumeric: true,
                render: (line) => formatNumber(line.sharpe, 2),
              },
              {
                key: "drawdown",
                header: "Baisse maximale",
                glossaryCode: "max-drawdown",
                isNumeric: true,
                render: (line) => formatRate(line.maxDrawdown, 1),
              },
              {
                key: "trades",
                header: "Allers et retours",
                isNumeric: true,
                render: (line) => String(line.trades),
              },
              {
                key: "exposure",
                header: "Temps investi",
                isNumeric: true,
                render: (line) => formatRate(line.exposure, 0),
              },
            ]}
          />
        }
      >
        <LineChart
          label={`L'agent et ses références, ${period}`}
          dates={run.curves.days}
          series={[
            { key: "agent", label: `Agent ${run.algorithm}`, values: curve(run.curves.agent) },
            { key: "held", label: "Achat conservé", values: curve(run.curves.buyAndHold) },
            {
              key: "crossing",
              label: "Croisement de moyennes",
              values: curve(run.curves.crossover),
            },
          ]}
          formatValue={(value) => formatNumber(value, 2)}
          formatAxisValue={(value) => formatNumber(value, 0)}
          formatAxisDate={axisMonth}
          formatDate={formatDayWithWeekday}
        />
      </ChartCard>
    </QuietCardsContext>
  );
}

/**
 * Ce que l'agent fait selon le régime du marché : part du temps investi, et stratégie apprise
 * derrière ⓘ.
 */
export function AgentRegimesCard({ run }: { run: AgentRunResponse }) {
  return (
    <Card title="Ce qu'il fait selon le marché">
      <ul className="flex flex-col gap-3">
        {run.regimes.map((line) => (
          <li key={line.regime}>
            {/* La stratégie apprise derrière ⓘ (EXT-233) : celle du régime actuel est écrite en
                haut de la colonne ; les chiffres restent visibles */}
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="inline-flex items-center font-medium text-text">
                {line.label}
                <CardHint title={line.label} text={line.strategy} />
              </span>
              <span className="font-numeric text-sm text-text-muted">
                investi {formatRate(line.exposure, 0)} de {sessionsText(line.sessions)}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * Un entraînement de l'agent, figé tel qu'il a été calculé (IA-AGT-01 à 04), dans l'espace de
 * travail de la page (EXT-233) : trois cases de la grille d'`AiAgentPage`. Au centre, le résumé, le
 * cours avec ses décisions, la comparaison aux références et ce qu'il fait selon le marché ; à
 * droite, le suivi face aux références, la fiche du modèle et ses limites ; dessous, sur toute
 * la largeur, le journal des décisions (avec leurs explications SHAP et LIME), la méthode et les
 * sources.
 */
export function AgentRunResult({ run }: { run: AgentRunResponse }) {
  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 xl:col-span-1">
        <AgentRunSummary run={run} />
        <AgentDecisionsChartCard run={run} />
        <AgentComparisonCard run={run} />
        <AgentRegimesCard run={run} />
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-6 xl:col-span-1 xl:col-start-auto">
        <AgentScoreboard run={run} />
        <AgentModelCard run={run} />
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-12 xl:col-span-3">
        <DecisionJournal run={run} />
        <MoreDetails label="Méthode et sources">
          <p className="text-xs text-text-muted">{run.method}</p>
          {run.sources.length > 0 && (
            <p className="text-xs text-text-muted">
              Sources :{" "}
              {run.sources.map((source) => `${source.name} (${source.licence})`).join(" ; ")}
            </p>
          )}
        </MoreDetails>
      </div>
    </>
  );
}
