import { axisMonth } from "@/features/strategies/utils/backtest-format";
import {
  formatDate,
  formatDayWithWeekday,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";
import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";

import { comparisonTakeaway, sessionsText } from "../utils/agent-text";
import { DecisionJournal } from "./DecisionJournal";

const START_VALUE = 100;

function curve(values: number[]): number[] {
  return values.map((value) => value * START_VALUE);
}

/** Un entraînement de l'agent, figé tel qu'il a été calculé (IA-AGT-01 à 04). */
export function AgentRunResult({ run }: { run: AgentRunResponse }) {
  const period = `du ${formatDate(run.testFirstDay)} au ${formatDate(run.testLastDay)}`;
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="strategie-proposee"
        className="glass-pane flex flex-col gap-2 p-6 md:p-8"
      >
        <h2 id="strategie-proposee" className="flex flex-wrap items-center gap-2 text-lg">
          {run.currentRegimeLabel ?? "Régime inconnu"} sur {run.symbol}
          <InfoBubble code="market-regime" label="Régime de marché" />
          <DataBadge kind={run.isSynthetic ? "synthetic" : "historical"} />
        </h2>
        <p className="max-w-2xl text-text">{run.proposedStrategy}</p>
        <p role="note" className="text-sm text-text-muted">
          {run.disclaimer}
        </p>
      </section>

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Ce qu'il fait selon le marché">
          <ul className="flex flex-col divide-y divide-[var(--hairline)]">
            {run.regimes.map((line) => (
              <li key={line.regime} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
                <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-medium text-text">{line.label}</span>
                  <span className="font-numeric text-sm text-text-muted">
                    investi {formatRate(line.exposure, 0)} de {sessionsText(line.sessions)}
                  </span>
                </p>
                <p className="text-sm text-text-muted">{line.strategy}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Ce qui pèse dans ses décisions">
          <ol className="flex flex-col gap-2">
            {run.importance.slice(0, 6).map((line) => {
              const largest = run.importance[0]?.effect ?? 1;
              const width = largest > 0 ? (line.effect / largest) * 100 : 0;
              return (
                <li key={line.feature} className="flex flex-col gap-1 text-sm">
                  <span>{line.label}</span>
                  <span aria-hidden="true" className="h-1.5 rounded-full bg-surface-2">
                    <span
                      className="block h-full rounded-full bg-[var(--chart-1)]"
                      style={{ width: `${String(width)}%` }}
                    />
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <DecisionJournal run={run} />

      <MoreDetails label="Méthode et sources">
        <p className="text-xs text-text-muted">{run.method}</p>
        <p className="text-xs text-text-muted">
          Appris du {formatDate(run.trainFirstDay)} au {formatDate(run.trainLastDay)}, graine{" "}
          {String(run.seed)}, {String(run.trainingSteps)} pas. Coût moyen d'un changement de
          position : {formatRate(run.averageCostRatio, 2)}.
          {!run.usesSentiment && " Sentiment des actualités écarté par l'administrateur."}
        </p>
        {run.sources.length > 0 && (
          <p className="text-xs text-text-muted">
            Sources :{" "}
            {run.sources.map((source) => `${source.name} (${source.licence})`).join(" ; ")}
          </p>
        )}
      </MoreDetails>
    </div>
  );
}
