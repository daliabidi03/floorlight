"""Les modèles comparés de la prédiction de tendance (IA-PRD-01, ADR-028 D4).

Chacun s'entraîne sur des lignes du jeu (`fit`) et prédit d'autres lignes (`predict`) : la
validation walk-forward choisit lesquelles. La référence naïve passe toujours en premier
(CLAUDE.md §10) ; un modèle qui ne la bat pas est montré comme tel.
"""

from typing import Protocol

import numpy as np
import numpy.typing as npt
import torch
from statsmodels.tsa.arima.model import ARIMA
from torch import nn
from xgboost import XGBRegressor

from app.domain.trend_features import HORIZON_SESSIONS, TrendDataset

FloatArray = npt.NDArray[np.float64]
IntArray = npt.NDArray[np.int64]

NAIVE = "NAIVE"
ARIMA_CODE = "ARIMA"
XGBOOST = "XGBOOST"
XGBOOST_SENTIMENT = "XGBOOST_SENTIMENT"
LSTM = "LSTM"

LABELS = {
    NAIVE: "Référence naïve (tendance moyenne)",
    ARIMA_CODE: "ARIMA(1,0,0)",
    XGBOOST: "XGBoost",
    XGBOOST_SENTIMENT: "XGBoost avec sentiment",
    LSTM: "LSTM",
}

# XGBoost : beaucoup de petits arbres, appris lentement, chacun sur 80 % des séances
XGB_TREES = 150
XGB_DEPTH = 3
XGB_LEARNING_RATE = 0.05
XGB_SUBSAMPLE = 0.8

# LSTM : 20 séances de variables par séquence, un petit réseau entraîné sur le processeur
SEQUENCE_LENGTH = 20
HIDDEN_SIZE = 16
EPOCHS = 20
BATCH_SIZE = 64
LEARNING_RATE = 5e-3


class TrendModel(Protocol):
    code: str

    def fit(self, data: TrendDataset, rows: IntArray) -> None: ...

    def predict(self, data: TrendDataset, rows: IntArray) -> FloatArray: ...


class NaiveDrift:
    """Prédit la tendance moyenne des cibles d'entraînement : ce qu'un modèle doit battre."""

    code = NAIVE

    def __init__(self) -> None:
        self.drift = 0.0

    def fit(self, data: TrendDataset, rows: IntArray) -> None:
        self.drift = float(np.mean(data.targets[rows]))

    def predict(self, data: TrendDataset, rows: IntArray) -> FloatArray:
        return np.full(len(rows), self.drift, dtype=np.float64)


class ArimaReturns:
    """AR(1) sur les rendements quotidiens (ARIMA(1,0,0)) : r(t+k) = μ + φ^k (r(t) - μ).

    La prévision des 5 séances est la somme des 5 prévisions quotidiennes (F-AI-04).
    """

    code = ARIMA_CODE

    def __init__(self) -> None:
        self.mean = 0.0
        self.phi = 0.0

    def fit(self, data: TrendDataset, rows: IntArray) -> None:
        returns = data.daily_returns[: int(rows.max()) + 1]
        fitted = ARIMA(returns, order=(1, 0, 0), trend="c").fit()
        params = dict(zip(fitted.model.param_names, fitted.params, strict=True))
        self.mean = float(params["const"])
        self.phi = float(params["ar.L1"])

    def horizon_weight(self) -> float:
        """Σ φ^k pour k = 1…5 : le poids du dernier rendement dans la prévision."""
        return float(sum(self.phi**step for step in range(1, HORIZON_SESSIONS + 1)))

    def predict(self, data: TrendDataset, rows: IntArray) -> FloatArray:
        last = data.daily_returns[rows]
        return HORIZON_SESSIONS * self.mean + self.horizon_weight() * (last - self.mean)


class XGBoostTrend:
    """Arbres de gradient sur les variables du jour (huit variables, aucune de l'avenir)."""

    code = XGBOOST

    def __init__(self, seed: int) -> None:
        self.model = XGBRegressor(
            n_estimators=XGB_TREES,
            max_depth=XGB_DEPTH,
            learning_rate=XGB_LEARNING_RATE,
            subsample=XGB_SUBSAMPLE,
            # Toutes les colonnes : un tirage ferait différer les deux XGBoost sans le sentiment
            colsample_bytree=1.0,
            tree_method="hist",
            random_state=seed,
            n_jobs=1,
        )

    def fit(self, data: TrendDataset, rows: IntArray) -> None:
        self.model.fit(data.features[rows], data.targets[rows])

    def predict(self, data: TrendDataset, rows: IntArray) -> FloatArray:
        return np.asarray(self.model.predict(data.features[rows]), dtype=np.float64)


class XGBoostSentimentTrend(XGBoostTrend):
    """Le même XGBoost, le sentiment en plus : sans titre, il prédit exactement pareil (F-AI-13)."""

    code = XGBOOST_SENTIMENT

    def fit(self, data: TrendDataset, rows: IntArray) -> None:
        self.model.fit(data.all_features()[rows], data.targets[rows])

    def predict(self, data: TrendDataset, rows: IntArray) -> FloatArray:
        return np.asarray(self.model.predict(data.all_features()[rows]), dtype=np.float64)


class _LstmNetwork(nn.Module):
    def __init__(self, inputs: int) -> None:
        super().__init__()
        self.lstm = nn.LSTM(inputs, HIDDEN_SIZE, batch_first=True)
        self.head = nn.Linear(HIDDEN_SIZE, 1)

    def forward(self, sequences: torch.Tensor) -> torch.Tensor:
        output, _ = self.lstm(sequences)
        result: torch.Tensor = self.head(output[:, -1, :]).squeeze(-1)
        return result


class LstmTrend:
    """Réseau récurrent sur 20 séances de variables, normalisées sur l'entraînement."""

    code = LSTM

    def __init__(self, seed: int) -> None:
        self.seed = seed
        self.network: _LstmNetwork | None = None
        self.feature_mean: FloatArray = np.zeros(1)
        self.feature_scale: FloatArray = np.ones(1)
        self.target_mean = 0.0
        self.target_scale = 1.0

    def sequences(self, data: TrendDataset, rows: IntArray) -> torch.Tensor:
        """Pour chaque ligne r, les variables normalisées des lignes r - 19 à r (le passé seul)."""
        scaled = (data.features - self.feature_mean) / self.feature_scale
        windows = np.stack([scaled[row - SEQUENCE_LENGTH + 1 : row + 1] for row in rows])
        return torch.tensor(windows, dtype=torch.float32)

    def fit(self, data: TrendDataset, rows: IntArray) -> None:
        usable = rows[rows >= SEQUENCE_LENGTH - 1]
        torch.manual_seed(self.seed)
        generator = np.random.default_rng(self.seed)
        self.feature_mean = data.features[usable].mean(axis=0)
        self.feature_scale = data.features[usable].std(axis=0) + 1e-9
        self.target_mean = float(data.targets[usable].mean())
        self.target_scale = float(data.targets[usable].std() + 1e-9)
        inputs = self.sequences(data, usable)
        targets = torch.tensor(
            (data.targets[usable] - self.target_mean) / self.target_scale, dtype=torch.float32
        )
        network = _LstmNetwork(data.features.shape[1])
        optimizer = torch.optim.Adam(network.parameters(), lr=LEARNING_RATE)
        loss_function = nn.MSELoss()
        network.train()
        for _ in range(EPOCHS):
            order = generator.permutation(len(usable))
            for start in range(0, len(order), BATCH_SIZE):
                batch = torch.tensor(order[start : start + BATCH_SIZE])
                optimizer.zero_grad()
                loss = loss_function(network(inputs[batch]), targets[batch])
                loss.backward()
                optimizer.step()
        network.eval()
        self.network = network

    def predict_sequences(self, sequences: torch.Tensor) -> FloatArray:
        if self.network is None:
            raise RuntimeError("LSTM non entraîné")
        with torch.no_grad():
            scaled: FloatArray = np.asarray(self.network(sequences).numpy(), dtype=np.float64)
        return scaled * self.target_scale + self.target_mean

    def predict(self, data: TrendDataset, rows: IntArray) -> FloatArray:
        return self.predict_sequences(self.sequences(data, rows))


def all_models(seed: int) -> list[TrendModel]:
    """La référence d'abord, puis les modèles qui doivent la battre."""
    return [
        NaiveDrift(),
        ArimaReturns(),
        XGBoostTrend(seed),
        XGBoostSentimentTrend(seed),
        LstmTrend(seed),
    ]
