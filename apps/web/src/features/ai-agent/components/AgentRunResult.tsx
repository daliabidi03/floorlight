import type { ReactNode } from "react";

import { axisMonth } from "@/features/strategies/utils/backtest-format";
import {
  formatDate,
  formatDayWithWeekday,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";
import { AlertTriangle } from "lucide-react";

import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { QuietCardsContext } from "@/shared/lib/surface";
import { SHORT_DESKTOP_QUERY, useMediaQuery } from "@/shared/lib/use-media-query";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";

import { comparisonLabel, contradictsRegimeRule, sessionsText } from "../utils/agent-text";
import { AgentDecisionsChartCard } from "./AgentDecisionsChartCard";
import { AgentModelCard, AgentModelFacts } from "./AgentModelCard";
import { AgentReasonsCard } from "./AgentReasonsCard";
import { AgentScoreboard } from "./AgentScoreboard";
import { AgentVerdict } from "./AgentVerdict";
import { DecisionJournal } from "./DecisionJournal";

const START_VALUE = 100;

function curve(values: number[]): number[] {
  return values.map((value) => value * START_VALUE);
}

type ComparisonLine = AgentRunResponse["comparison"][number];

interface ComparisonMeasure {
  key: string;
  label: string;
  glossaryCode?: GlossaryCode;
  text: (line: ComparisonLine) => string;
}

/** Les mesures que l'ai-service calcule pour l'agent et ses deux références, dans l'ordre de lecture. */
const COMPARISON_MEASURES: ComparisonMeasure[] = [
  { key: "return", label: "Rendement", text: (line) => formatPercent(line.totalReturn) },
  {
    key: "volatility",
    label: "Volatilité annuelle",
    glossaryCode: "volatility",
    text: (line) => formatRate(line.annualVolatility, 1),
  },
  {
    key: "sharpe",
    label: "Sharpe",
    glossaryCode: "sharpe-ratio",
    text: (line) => formatNumber(line.sharpe, 2),
  },
  {
    key: "drawdown",
    label: "Baisse maximale",
    glossaryCode: "max-drawdown",
    text: (line) => formatRate(line.maxDrawdown, 1),
  },
  { key: "trades", label: "Allers et retours", text: (line) => String(line.trades) },
  { key: "exposure", label: "Temps investi", text: (line) => formatRate(line.exposure, 0) },
];

/**
 * La performance comparée (EXT-233, EXT-250) : une question, sa réponse en mots, les trois
 * rendements, puis la courbe de l'agent et de ses deux références sur une période qu'il n'a jamais
 * vue. Les barres et le tableau des mesures sont repliés ; le régime en cours est dans « Ses
 * décisions », à côté de ce que l'agent a fait.
 */
export function AgentPerformancePanel({ run }: { run: AgentRunResponse }) {
  const isShortDesktop = useMediaQuery(SHORT_DESKTOP_QUERY);
  const period = `du ${formatDate(run.testFirstDay)} au ${formatDate(run.testLastDay)}`;
  return (
    <QuietCardsContext value={false}>
      <Card
        isPanel
        title={`L'agent a-t-il fait mieux sur ${run.symbol} ?`}
        headingLevel={2}
        className="xl:[@media(max-height:800px)]:[--panel-padding:0.75rem]"
      >
        <div className="flex flex-col gap-4 xl:[@media(max-height:800px)]:gap-2">
          <AgentVerdict run={run} />
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
            <span>Pour 100 investis, {period}, une période qu'il n'a jamais vue</span>
            <DataBadge kind={run.isSynthetic ? "synthetic" : "historical"} />
          </p>
          {/* La courbe, pièce maîtresse du panneau (image 2) */}
          <LineChart
            label={`L'agent et ses références, ${period}`}
            dates={run.curves.days}
            series={[
              { key: "agent", label: `Agent ${run.algorithm}`, values: curve(run.curves.agent) },
              { key: "held", label: "Acheter et garder", values: curve(run.curves.buyAndHold) },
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
            isToggleable
            height={isShortDesktop ? 176 : 240}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="note" className="text-xs text-text-muted">
              {run.disclaimer}
            </p>
            {/* Et ensuite ? Un autre actif ou l'autre méthode, dans l'onglet qui entraîne */}
            <ButtonLink to="/ai-agent?onglet=configuration" variant="secondary" size="sm">
              Essayer autre chose
            </ButtonLink>
          </div>
          {/* Le rendement et la baisse maximale en barres, l'une sous l'autre sur toute la largeur */}
          <FoldedPanel title="Rendement et baisse maximale" mountsOnOpen>
            <AgentScoreboard run={run} isEmbedded />
          </FoldedPanel>
          {/* Les mesures en lignes, les stratégies en colonnes (critique du 23/11/2026) */}
          <FoldedPanel title="Toutes les mesures comparées" mountsOnOpen>
            <DataTable<ComparisonMeasure>
              caption="L'agent face à ses références"
              rows={COMPARISON_MEASURES}
              getRowId={(measure) => measure.key}
              isDense
              hasCardsOnPhone
              // Les libellés restent en place si le tableau défile de côté (EXT-236-R2)
              hasStickyFirstColumn
              csvFileName={`agent-${run.symbol}-${run.algorithm}-comparaison.csv`}
              emptyState={
                <EmptyState title="Aucune mesure" isCompact description="Relancez l'agent." />
              }
              columns={[
                {
                  key: "measure",
                  header: "Mesure",
                  // La bulle dans le fil du libellé : il peut passer à la ligne sans que la bulle soit
                  // rejetée au bord (sur une seule ligne, la troisième colonne débordait)
                  render: (measure) => (
                    // Le libellé peut passer à la ligne : la colonne coupée du passage 3 était pire
                    <span>
                      {measure.label}
                      {measure.glossaryCode !== undefined && (
                        <span className="ml-1 inline-block align-middle">
                          <InfoBubble code={measure.glossaryCode} label={measure.label} />
                        </span>
                      )}
                    </span>
                  ),
                  csvValue: (measure) => measure.label,
                },
                ...run.comparison.map((line) => ({
                  key: line.code,
                  header: comparisonLabel(line),
                  isNumeric: true,
                  // « Croisement de moyennes » passe sur deux lignes au lieu d'élargir le tableau
                  isHeaderWrapped: true,
                  render: (measure: ComparisonMeasure) => measure.text(line),
                  csvValue: (measure: ComparisonMeasure) => measure.text(line),
                })),
              ]}
            />
          </FoldedPanel>
        </div>
      </Card>
    </QuietCardsContext>
  );
}

/**
 * Ce que l'agent fait selon le régime du marché : part des séances investies, puis la règle prudente
 * du régime, écrite comme telle (un texte fixe de l'ai-service, pas ce que l'agent a appris) ;
 * quand l'agent a fait autrement, l'écran le dit (EXT-236-R2, § 0.7 : « 100 % investi en baisse »
 * à côté de « alléger et attendre »).
 */
export function AgentRegimesCard({ run }: { run: AgentRunResponse }) {
  return (
    <Card
      isPanel
      className="h-full"
      title="Ce qu'il fait selon le marché"
      description="La part des séances où il était investi, puis la règle prudente du régime, qu'il n'a pas apprise."
      headingLevel={2}
    >
      <ul className="flex flex-col gap-4">
        {run.regimes.map((line) => {
          const isContradicted = contradictsRegimeRule(line.regime, line.exposure);
          return (
            <li key={line.regime} className="flex flex-col gap-1.5">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="inline-flex items-center gap-1.5 font-medium text-text">
                  {line.label}
                  <InfoBubble code="market-regime" label={line.label} />
                  {line.regime === run.currentRegime && (
                    <span className="rounded-full border border-accent/50 px-2 text-xs font-medium text-accent-text">
                      En cours
                    </span>
                  )}
                </span>
                <span className="font-numeric text-sm text-text-muted">
                  investi {formatRate(line.exposure, 0)} de {sessionsText(line.sessions)}
                </span>
              </p>
              <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-2">
                <span
                  className="block h-full rounded-full bg-[var(--chart-1)]"
                  style={{ width: `${String(Math.round(line.exposure * 100))}%` }}
                />
              </span>
              <p className="text-xs text-text-muted">Règle prudente : {line.strategy}</p>
              {isContradicted && (
                <p className="flex items-center gap-1.5 text-xs text-warning-text">
                  <AlertTriangle size={12} aria-hidden="true" className="shrink-0" />
                  Il ne l'a pas suivie.
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** La méthode et les sources d'un entraînement, rangées sous « Pour aller plus loin » (EXT-236). */
export function AgentRunSources({ run }: { run: AgentRunResponse }) {
  return (
    <MoreDetails label="Méthode et sources">
      <p className="text-xs text-text-muted">{run.method}</p>
      {run.sources.length > 0 && (
        <p className="text-xs text-text-muted">
          Sources : {run.sources.map((source) => `${source.name} (${source.licence})`).join(" ; ")}
        </p>
      )}
    </MoreDetails>
  );
}

/**
 * Un entraînement de l'agent, figé tel qu'il a été calculé (IA-AGT-01 à 04) : l'onglet « Résultat »
 * de la page. La réponse et la courbe au centre ; à côté, ce qui a pesé, les autres entraînements,
 * puis le détail du modèle, replié.
 */
export function AgentRunSummary({ run, runsNav }: { run: AgentRunResponse; runsNav: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
      {/* Enveloppée : un panneau étiré laisserait un vide sous ses volets */}
      <div className="min-w-0">
        <AgentPerformancePanel run={run} />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <div>
          <AgentReasonsCard run={run} />
        </div>
        {runsNav}
        <FoldedPanel title="Explicabilité et limites du modèle" mountsOnOpen>
          <AgentModelCard run={run} />
        </FoldedPanel>
        <FoldedPanel title="Méthode et configuration du modèle" mountsOnOpen>
          <AgentModelFacts run={run} />
          <div className="mt-4">
            <AgentRunSources run={run} />
          </div>
        </FoldedPanel>
      </div>
    </div>
  );
}

/**
 * Les décisions de l'agent, expliquées (EXT-243, A.2 n° 7) : le cours et ses décisions, ce qu'il
 * fait selon le marché, puis le journal des décisions et l'explication de celle choisie.
 */
export function AgentRunDecisions({ run }: { run: AgentRunResponse }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <AgentDecisionsChartCard run={run} />
        </div>
        <div className="min-w-0">
          <AgentRegimesCard run={run} />
        </div>
      </div>
      <DecisionJournal run={run} />
    </div>
  );
}
