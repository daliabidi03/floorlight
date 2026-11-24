import type { ReactNode } from "react";

import { SourcesLine } from "@/features/markets/components/SourcesLine";
import type { TrendPredictionResponse } from "@/shared/lib/api/generated/ai-service";
import { formatDate, formatDateTime, formatMoney, formatRate } from "@/shared/i18n/format";
import type { CurrencyCode } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ExplainCard } from "@/shared/ui/ExplainCard";
import { Notice } from "@/shared/ui/Notice";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { TermLabel } from "@/shared/ui/TermLabel";

import {
  chosenScores,
  DIRECTION_LABELS,
  formatFeatureValue,
  formatModelOutput,
  intervalLabelOf,
  intervalText,
  verdictOf,
} from "../utils/prediction-text";
import { ModelComparisonTable } from "./ModelComparisonTable";
import { ModelName } from "./ModelName";
import { TrendGuide } from "./TrendGuide";

function Figure({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-card surface-glass border p-3">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="font-numeric text-lg text-text">{children}</dd>
    </div>
  );
}

/**
 * Une prédiction de tendance telle qu'affichée (IA-PRD-01, CLAUDE.md §10) : la variation prévue et
 * son intervalle, la référence naïve à battre, la date et la version du modèle, son explication
 * (SHAP, LIME), la comparaison des modèles, les sources et l'avertissement. Sert à la fiche actif
 * comme à « Mes analyses », où elle est rouverte sans recalcul.
 */
export function TrendPredictionView({ prediction }: { prediction: TrendPredictionResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { model, explanation } = prediction;
  const verdict = verdictOf(model);
  const coverage = chosenScores(model)?.intervalCoverage;
  const currency = prediction.currency as CurrencyCode;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-lg font-semibold text-text">{DIRECTION_LABELS[prediction.direction]}</p>
        <ChangeValue ratio={prediction.expectedChange} className="text-lg" />
        <span className="text-sm text-text-muted">
          sur {prediction.horizonSessions} séances, depuis la clôture du{" "}
          {formatDate(prediction.lastDay)}
        </span>
        {prediction.hasSyntheticDays && <DataBadge kind="synthetic" />}
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Figure label={<TermLabel label="Variation prévue" code="trend-prediction" />}>
          <ChangeValue ratio={prediction.expectedChange} />
        </Figure>
        <Figure
          label={<TermLabel label={intervalLabelOf(prediction)} code="prediction-interval" />}
        >
          {intervalText(prediction)}
        </Figure>
        <Figure label={<TermLabel label="Prix attendu" code="expected-price" />}>
          {formatMoney(prediction.expectedPrice, currency)}
        </Figure>
        <Figure label={<TermLabel label="Référence naïve" code="naive-baseline" />}>
          <ChangeValue ratio={prediction.baselineChange} />
        </Figure>
      </dl>
      {verdict !== null && (
        <Notice
          tone={verdict.beats ? "info" : "warning"}
          title={verdict.beats ? "Le modèle bat la référence" : "Le modèle ne bat pas la référence"}
        >
          {verdict.text}
        </Notice>
      )}
      <ExplainCard
        sentence={explanation.sentence}
        method={explanation.method}
        outputLabel={explanation.outputLabel}
        outputGlossaryCode="log-return"
        rowGlossaryCode="model-features"
        baseValue={explanation.baseValue}
        output={explanation.prediction}
        formatOutput={formatModelOutput}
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
        checkWeights={explanation.limeWeights.map((item) => ({
          key: item.feature,
          label: item.label,
          weight: item.weight,
        }))}
        confidence={
          <p className="text-sm text-text-muted">
            {/* La mesure d'abord, la cible ensuite : l'intervalle n'a pas tenu sa cible (AUD-18) */}
            {coverage === undefined
              ? `Niveau de confiance : intervalle visé à ${formatRate(prediction.intervalLevel, 0)} des fois, ${intervalText(prediction)} ; sa couverture n'est pas encore mesurée.`
              : `Niveau de confiance : sur les séances de test, la vraie variation est tombée dans son intervalle ${formatRate(coverage, 0)} des fois, pour ${formatRate(prediction.intervalLevel, 0)} visés ; ici, ${intervalText(prediction)}.`}
          </p>
        }
      />
      {/* Le titre du volet est déjà un bouton : la bulle « C'est quoi ? » va dans le contenu */}
      <FoldedPanel title={`Comparaison des modèles (${String(model.scores.length)})`}>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-text-muted">
            <TermLabel label="Validation walk-forward" code="walk-forward" /> : séances de test du{" "}
            {formatDate(model.firstTestDay)} au {formatDate(model.lastTestDay)}, jamais vues par le
            modèle au moment de prédire.
          </p>
          <ModelComparisonTable model={model} />
        </div>
      </FoldedPanel>
      <TrendGuide />
      <p className="text-sm text-text-muted">
        <ModelName algorithm={model.chosenAlgorithm} label={model.chosenLabel} />, version{" "}
        {model.version} pour {model.symbol}, entraîné le {formatDateTime(model.trainedAt, timezone)}{" "}
        · prévision calculée le {formatDateTime(prediction.computedAt, timezone)} · graine{" "}
        {model.seed}
      </p>
      <SourcesLine sources={model.dataSources} timezone={timezone} />
      <p role="note" className="text-sm font-medium text-warning-text">
        {prediction.disclaimer}
      </p>
    </div>
  );
}
