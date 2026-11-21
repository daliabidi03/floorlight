import { Activity, BrainCircuit, Landmark, Newspaper } from "lucide-react";

import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { useInstrumentSentiment } from "@/features/predictions/hooks/useSentiment";
import { useTrendPrediction } from "@/features/predictions/hooks/useTrendPrediction";

import { useInstrumentFundamentals } from "../hooks/useInstrumentFundamentals";
import { useTechnicalReadings } from "../hooks/useTechnicalReadings";
import {
  beatsNaiveBaseline,
  fundamentalsPreviewOf,
  predictionPreviewOf,
  sentimentPreviewOf,
  technicalPreviewOf,
} from "../utils/overview-previews";
import { OverviewPreviewCard } from "./OverviewPreviewCard";

/** Aperçu de l'onglet Technique : les mêmes lectures (RSI, moyennes, MACD) que l'onglet. */
function TechnicalPreview({ symbol }: { symbol: string }) {
  const { readings, error } = useTechnicalReadings(symbol);
  const preview = readings === null ? null : technicalPreviewOf(readings);
  return (
    <OverviewPreviewCard
      title="Technique"
      icon={<Activity size={18} />}
      tab="technique"
      isLoading={readings === null && error === null}
      problem={error === null ? (preview?.problem ?? null) : toProblem(error).detail}
      figures={preview?.figures ?? []}
    />
  );
}

/** Aperçu de l'onglet Fondamentaux : deux ou trois chiffres selon la classe d'actifs. */
function FundamentalsPreview({ symbol }: { symbol: string }) {
  const { fundamentals, isLoading, error } = useInstrumentFundamentals(symbol);
  const preview = fundamentals === null ? null : fundamentalsPreviewOf(fundamentals);
  return (
    <OverviewPreviewCard
      title="Fondamentaux"
      icon={<Landmark size={18} />}
      tab="fondamentaux"
      isLoading={isLoading}
      problem={error === null ? (preview?.problem ?? null) : toProblem(error).detail}
      figures={preview?.figures ?? []}
    />
  );
}

/**
 * Aperçu de la prédiction (IA-PRD-01) : variation prévue, intervalle, prix attendu, et ce que vaut
 * le modèle face à la référence naïve : jamais une certitude, jamais un conseil.
 */
function PredictionPreview({ symbol }: { symbol: string }) {
  const { prediction, isLoading, hasNoModel, problem } = useTrendPrediction(symbol);
  const beats = prediction === null ? null : beatsNaiveBaseline(prediction.model);
  return (
    <OverviewPreviewCard
      title="Prédiction IA"
      icon={<BrainCircuit size={18} />}
      iconTone="ai"
      tab="prediction"
      isLoading={isLoading}
      problem={
        problem !== null
          ? problem.detail
          : hasNoModel
            ? "Aucun modèle entraîné pour cet instrument."
            : null
      }
      figures={prediction === null ? [] : predictionPreviewOf(prediction).figures}
      note={
        prediction === null ? undefined : (
          <p>
            {beats === true && "Le modèle fait mieux que la référence naïve. "}
            {beats === false && "Le modèle ne fait pas mieux que la référence naïve. "}
            Aide à la décision, pas un conseil en investissement.
          </p>
        )
      }
    />
  );
}

/** Aperçu du sentiment (IA-SNT-01) : score du jour, moyenne sur 7 jours, titres analysés. */
function SentimentPreview({ symbol }: { symbol: string }) {
  const { sentiment, isLoading, problem } = useInstrumentSentiment(symbol);
  const preview = sentiment === null ? null : sentimentPreviewOf(sentiment);
  return (
    <OverviewPreviewCard
      title="Actualités et sentiment"
      icon={<Newspaper size={18} />}
      iconTone="ai"
      tab="actualites"
      isLoading={isLoading}
      problem={problem !== null ? problem.detail : (preview?.problem ?? null)}
      figures={preview?.figures ?? []}
    />
  );
}

/**
 * Les quatre aperçus de l'Aperçu (EXT-230) : Technique et Fondamentaux côte à côte, puis la
 * Prédiction IA et le sentiment (rôles avec `ai:use`). Chacun lit les données de son onglet : y
 * passer ne redemande rien.
 */
export function OverviewPreviews({
  instrument,
  canUseAi,
}: {
  instrument: InstrumentDetail;
  canUseAi: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <TechnicalPreview symbol={instrument.symbol} />
      <FundamentalsPreview symbol={instrument.symbol} />
      {canUseAi && <PredictionPreview symbol={instrument.symbol} />}
      {canUseAi && <SentimentPreview symbol={instrument.symbol} />}
    </div>
  );
}
