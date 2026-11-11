import { describe, expect, it } from "vitest";

import { modelTermOf } from "./model-terms";

describe("modelTermOf (EXT-73)", () => {
  it("donne à chacun des cinq modèles son terme du glossaire", () => {
    expect(["NAIVE", "ARIMA", "XGBOOST", "XGBOOST_SENTIMENT", "LSTM"].map(modelTermOf)).toEqual([
      "naive-baseline",
      "arima-model",
      "xgboost-model",
      "xgboost-sentiment-model",
      "lstm-model",
    ]);
  });

  it("ne devine rien pour un modèle inconnu", () => {
    expect(modelTermOf("RANDOM_FOREST")).toBeNull();
  });
});
