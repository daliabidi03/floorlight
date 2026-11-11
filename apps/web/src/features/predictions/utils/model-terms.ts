import type { GlossaryCode } from "@/shared/lib/glossary";

/**
 * Le terme du glossaire de chaque modèle de la tendance (EXT-73) : comment il est construit,
 * entraîné et utilisé. Les codes sont ceux de ai-service (`trend_models.py`).
 */
const MODEL_TERMS: Readonly<Record<string, GlossaryCode>> = {
  NAIVE: "naive-baseline",
  ARIMA: "arima-model",
  XGBOOST: "xgboost-model",
  XGBOOST_SENTIMENT: "xgboost-sentiment-model",
  LSTM: "lstm-model",
};

/** Le terme qui explique un modèle, ou `null` pour un modèle que l'interface ne connaît pas. */
export function modelTermOf(algorithm: string): GlossaryCode | null {
  return MODEL_TERMS[algorithm] ?? null;
}
