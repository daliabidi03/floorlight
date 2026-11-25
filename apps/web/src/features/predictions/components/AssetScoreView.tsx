import { useState } from "react";

import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { formatDate, formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  AssetScoreResponse,
  ScoreExplanationResponse,
} from "@/shared/lib/api/generated/ai-service";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ExplainCard } from "@/shared/ui/ExplainCard";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { baselineSentence, scoreLevel } from "../utils/asset-score-text";
import { formatFeatureValue, formatModelOutput } from "../utils/prediction-text";

type Side = "risk" | "performance";

const SIDES: { value: Side; label: string }[] = [
  { value: "risk", label: "Le risque" },
  { value: "performance", label: "La performance" },
];
const PERCENT_DIGITS = 1;

function formatVolatility(value: number): string {
  return formatRate(value, PERCENT_DIGITS);
}

function ScoreMeter({ label, code, score }: { label: string; code: GlossaryCode; score: number }) {
  return (
    <div className="flex flex-col gap-2 rounded-card surface-glass border p-4">
      <p className="text-sm text-text-muted">
        <TermLabel label={label} code={code} />
      </p>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-[2.5rem] leading-none font-normal text-text lining-nums tabular-nums">
          {formatNumber(String(score), 0)}
        </span>
        <span className="text-sm text-text-muted">sur 100, {scoreLevel(score)}</span>
      </p>
      {/* La note est écrite juste au-dessus : la barre n'apporte rien aux lecteurs d'écran */}
      <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-[var(--chart-1)]"
          style={{ width: `${String(score)}%` }}
        />
      </div>
    </div>
  );
}

function Explanation({
  explanation,
  method,
  formatOutput,
  code,
}: {
  explanation: ScoreExplanationResponse;
  method: string;
  formatOutput: (value: number) => string;
  code: GlossaryCode;
}) {
  return (
    <ExplainCard
      title="Pourquoi cette note ?"
      sentence={explanation.sentence}
      method={method}
      outputLabel={explanation.outputLabel}
      outputGlossaryCode={code}
      baseValue={explanation.baseValue}
      output={explanation.prediction}
      formatOutput={formatOutput}
      localLabel="Cet instrument"
      barTone="neutral"
      contributions={explanation.contributions.map((item) => ({
        key: item.feature,
        label: item.label,
        valueText: formatFeatureValue(item.value, item.unit),
        contribution: item.contribution,
      }))}
      globalImportance={explanation.globalImportance.map((item) => ({
        key: item.feature,
        label: item.label,
        importance: item.importance,
      }))}
      checkWeights={(explanation.limeWeights ?? []).map((item) => ({
        key: item.feature,
        label: item.label,
        weight: item.weight,
      }))}
    />
  );
}

/**
 * Les notes d'un instrument telles qu'affichées (IA-PRD-04, CLAUDE.md §10) : risque et performance
 * attendue de 0 à 100, ce qu'ils valent en clair, l'incertitude, la comparaison aux références, et
 * l'explication de chaque note. Sert à la fiche actif comme à « Mes analyses ».
 */
export function AssetScoreView({ score }: { score: AssetScoreResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const [side, setSide] = useState<Side>("risk");
  const { model } = score;
  const verdict = baselineSentence(model.scores);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ScoreMeter label="Note de risque" code="asset-risk-score" score={score.riskScore} />
        <ScoreMeter
          label="Note de performance attendue"
          code="expected-performance"
          score={score.performanceScore}
        />
      </div>
      {score.hasSyntheticDays && <DataBadge kind="synthetic" />}
      <TakeawayLine>
        sur {score.horizonSessions} séances, le modèle attend une volatilité annualisée de{" "}
        {formatVolatility(score.expectedVolatility)}, contre{" "}
        {formatVolatility(score.currentVolatility)} aujourd'hui, et une variation de{" "}
        <ChangeValue ratio={score.expectedChange} />, entre{" "}
        <ChangeValue ratio={score.lowerChange} /> et <ChangeValue ratio={score.upperChange} />{" "}
        (intervalle visé à {formatRate(score.intervalLevel, 0)} des fois ; sa couverture n'est pas
        mesurée pour ce score).
      </TakeawayLine>
      <Notice
        tone={verdict.beatsBoth ? "info" : "warning"}
        title={verdict.beatsBoth ? "Le modèle bat ses références" : "À lire avec prudence"}
      >
        {verdict.text}
      </Notice>
      {!score.isInBasket && (
        <Notice tone="info" title="Instrument hors du panier appris">
          La note s'appuie sur ce que le modèle a appris sur d'autres actifs.
        </Notice>
      )}
      <SegmentedControl label="Note à expliquer" value={side} options={SIDES} onChange={setSide} />
      {side === "risk" ? (
        <Explanation
          explanation={score.riskExplanation}
          method={score.method}
          formatOutput={formatVolatility}
          code="volatility"
        />
      ) : (
        <Explanation
          explanation={score.performanceExplanation}
          method={score.method}
          formatOutput={formatModelOutput}
          code="log-return"
        />
      )}
      <p className="text-sm text-text-muted">
        Version {model.version} du modèle commun, entraînée le{" "}
        {formatDateTime(model.trainedAt, timezone)} sur {model.symbols.length} instruments ; note
        calculée le {formatDateTime(score.computedAt, timezone)}, sur la clôture du{" "}
        {formatDate(score.lastDay)}.
      </p>
      <SourcesLine sources={model.dataSources} timezone={timezone} />
      <p role="note" className="text-sm font-medium text-warning-text">
        {score.disclaimer}
      </p>
    </div>
  );
}
