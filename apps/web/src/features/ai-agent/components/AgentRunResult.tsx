import { axisMonth } from "@/features/strategies/utils/backtest-format";
import {
  formatDate,
  formatDayWithWeekday,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

import type { AgentRunResponse } from "@/shared/lib/api/generated/ai-service";
import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { QuietCardsContext } from "@/shared/lib/surface";
import { Card } from "@/shared/ui/Card";
import { CardHint } from "@/shared/ui/CardHint";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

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
  const isBetter = beatsReferences(run.comparison);
  return (
    // Le verdict d'abord (EXT-236) : en grand, en mots et jamais derrière ⓘ ; le régime et la
    // stratégie proposée dessous ; l'avertissement ferme le panneau
    <section
      aria-labelledby="strategie-proposee"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-5"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2
          id="strategie-proposee"
          className="flex flex-wrap items-center gap-2 text-lg font-semibold"
        >
          {run.currentRegimeLabel ?? "Régime inconnu"} sur {run.symbol}
          <InfoBubble code="market-regime" label="Régime de marché" />
          <DataBadge kind={run.isSynthetic ? "synthetic" : "historical"} />
        </h2>
      </div>
      {/* Le verdict, l'information la plus importante, sur toute la largeur (critique du
          23/11/2026) : en mots, avec son icône, jamais derrière ⓘ */}
      <p
        className={classNames(
          "flex items-center gap-2 rounded-field border px-3 py-2 text-base font-medium",
          isBetter
            ? "border-gain/40 bg-gain/10 text-gain-text"
            : "border-warning/50 bg-warning/10 text-warning-text",
        )}
      >
        {isBetter ? (
          <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
        ) : (
          <AlertTriangle size={18} aria-hidden="true" className="shrink-0" />
        )}
        <span>
          {isBetter ? "Bat ses références sur le test" : "Ne bat pas sa référence sur le test"}
        </span>
      </p>
      <p className="max-w-2xl text-text">{run.proposedStrategy}</p>
      {/* Ce que le verdict n'est pas, en une ligne discrète : le bandeau de l'en-tête dit déjà la
          simulation */}
      <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-text-muted">
        <p className="font-medium text-text">Aide à la décision, pas un ordre.</p>
        <p role="note">{run.disclaimer}</p>
      </div>
    </section>
  );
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
 * L'agent face à ses références, sur une période qu'il n'a jamais vue (IA-AGT-03) : courbes sur 100
 * au départ et tableau des mesures. Sa description reste écrite : elle dit que la période est
 * nouvelle pour l'agent, ce qui donne son sens à la comparaison.
 */
export function AgentComparisonCard({ run }: { run: AgentRunResponse }) {
  const period = `du ${formatDate(run.testFirstDay)} au ${formatDate(run.testLastDay)}`;
  const takeaway = comparisonTakeaway(run.comparison);
  return (
    <QuietCardsContext value={false}>
      {/* Le tableau d'abord, puis les courbes (EXT-236) : les chiffres se comparent d'un coup
          d'œil, sans rien déplier */}
      <Card
        isPanel
        title="L'agent face à ses références"
        description={`Sur 100 au départ, ${period}, une période qu'il n'a jamais vue`}
        headingLevel={2}
      >
        <div className="flex flex-col gap-5">
          {/* Les mesures en lignes, les stratégies en colonnes (critique du 23/11/2026) : sept
              colonnes débordaient de la zone centrale ; quatre y tiennent */}
          <DataTable<ComparisonMeasure>
            caption="L'agent face à ses références"
            rows={COMPARISON_MEASURES}
            getRowId={(measure) => measure.key}
            isDense
            hasCardsOnPhone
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
                  <>
                    {measure.label}
                    {measure.glossaryCode !== undefined && (
                      <span className="ml-1 inline-block align-middle">
                        <InfoBubble code={measure.glossaryCode} label={measure.label} />
                      </span>
                    )}
                  </>
                ),
                csvValue: (measure) => measure.label,
              },
              ...run.comparison.map((line) => ({
                key: line.code,
                header: line.label,
                isNumeric: true,
                render: (measure: ComparisonMeasure) => measure.text(line),
                csvValue: (measure: ComparisonMeasure) => measure.text(line),
              })),
            ]}
          />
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
            height={260}
          />
          {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
        </div>
      </Card>
    </QuietCardsContext>
  );
}

/**
 * Ce que l'agent fait selon le régime du marché : part du temps investi, et stratégie apprise
 * derrière ⓘ.
 */
export function AgentRegimesCard({ run }: { run: AgentRunResponse }) {
  return (
    <Card isPanel title="Ce qu'il fait selon le marché" headingLevel={2}>
      <ul className="flex flex-col gap-4">
        {run.regimes.map((line) => (
          <li key={line.regime} className="flex flex-col gap-1.5">
            {/* La stratégie apprise derrière ⓘ (EXT-233) : celle du régime actuel est écrite en
                haut de la colonne ; la part du temps investi se lit en barre et en chiffres */}
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="inline-flex items-center font-medium text-text">
                {line.label}
                <CardHint title={line.label} text={line.strategy} />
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
          </li>
        ))}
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
 * Un entraînement de l'agent, figé tel qu'il a été calculé (IA-AGT-01 à 04), dans l'espace de
 * travail de la page (EXT-233, EXT-236) : trois cases de la grille d'`AiAgentPage`. Au centre, le
 * verdict, les résultats comparatifs (tableau puis courbes), le cours avec ses décisions et ce qu'il
 * fait selon le marché ; à droite, la performance face aux références, la fiche du modèle,
 * l'explicabilité et les limites ; dessous, le journal des décisions puis l'explication de la décision
 * choisie.
 */
export function AgentRunResult({ run }: { run: AgentRunResponse }) {
  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 xl:col-span-1">
        <AgentRunSummary run={run} />
        <AgentComparisonCard run={run} />
        <AgentDecisionsChartCard run={run} />
        <AgentRegimesCard run={run} />
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-6 xl:col-span-1 xl:col-start-auto">
        <AgentScoreboard run={run} />
        <AgentModelCard run={run} />
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-12 xl:col-span-3">
        <DecisionJournal run={run} />
      </div>
    </>
  );
}
