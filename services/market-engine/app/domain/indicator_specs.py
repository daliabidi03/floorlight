"""Indicateur demandé par le graphique : son type et ses paramètres, écrits « SMA:20 » (ANA-01).

| Écriture            | Indicateur                                   | Panneau      |
|---------------------|----------------------------------------------|--------------|
| `SMA:20`, `EMA:50`  | moyenne mobile simple, exponentielle         | prix         |
| `BOLLINGER:20:2`    | bandes de Bollinger (période, écarts-types)  | prix         |
| `RSI:14`            | indice de force relative                     | à part       |
| `MACD:12:26:9`      | MACD (rapide, lente, signal)                 | à part       |
| `ATR:14`            | étendue moyenne vraie                        | à part       |
"""

from dataclasses import dataclass
from enum import StrEnum

MIN_PERIOD = 2
MAX_PERIOD = 400
MIN_BAND_WIDTH = 0.5
MAX_BAND_WIDTH = 4.0
# Bougies de plus que la période pour qu'un lissage exponentiel ait oublié son point de départ
CONVERGENCE_FACTOR = 3


class IndicatorKind(StrEnum):
    SMA = "SMA"
    EMA = "EMA"
    BOLLINGER = "BOLLINGER"
    RSI = "RSI"
    MACD = "MACD"
    ATR = "ATR"


class IndicatorPane(StrEnum):
    """PRICE : tracé sur les prix ; OWN : dans un panneau à part, avec sa propre échelle."""

    PRICE = "PRICE"
    OWN = "OWN"


PARAMETER_COUNT = {
    IndicatorKind.SMA: 1,
    IndicatorKind.EMA: 1,
    IndicatorKind.BOLLINGER: 2,
    IndicatorKind.RSI: 1,
    IndicatorKind.MACD: 3,
    IndicatorKind.ATR: 1,
}
PRICE_PANE_KINDS = frozenset({IndicatorKind.SMA, IndicatorKind.EMA, IndicatorKind.BOLLINGER})


@dataclass(frozen=True, slots=True)
class IndicatorSpec:
    kind: IndicatorKind
    periods: tuple[int, ...]
    band_width: float | None = None

    @property
    def text(self) -> str:
        """Écriture normalisée, ex. « BOLLINGER:20:2 »."""
        parameters = [str(period) for period in self.periods]
        if self.band_width is not None:
            parameters.append(f"{self.band_width:g}")
        return ":".join([self.kind.value, *parameters])

    @property
    def pane(self) -> IndicatorPane:
        return IndicatorPane.PRICE if self.kind in PRICE_PANE_KINDS else IndicatorPane.OWN

    @property
    def warm_up(self) -> int:
        """Bougies chargées en plus des bougies affichées : la première affichée est déjà juste."""
        longest = max(self.periods)
        if self.kind in (IndicatorKind.SMA, IndicatorKind.BOLLINGER):
            return longest - 1
        if self.kind is IndicatorKind.MACD:
            return CONVERGENCE_FACTOR * longest + min(self.periods)
        return CONVERGENCE_FACTOR * longest


def parse_spec(text: str) -> IndicatorSpec:
    """Lit « SMA:20 » ; lève ValueError avec une phrase en français si l'écriture est invalide."""
    name, *parameters = text.strip().upper().split(":")
    if name not in IndicatorKind.__members__:
        known = ", ".join(kind.value for kind in IndicatorKind)
        raise ValueError(f"Indicateur inconnu : {name} (connus : {known}).")
    kind = IndicatorKind(name)
    if len(parameters) != PARAMETER_COUNT[kind]:
        raise ValueError(
            f"{kind.value} attend {PARAMETER_COUNT[kind]} paramètre(s), ex. {_example(kind)}."
        )
    if kind is IndicatorKind.BOLLINGER:
        return IndicatorSpec(kind, (_period(parameters[0]),), _band_width(parameters[1]))
    periods = tuple(_period(parameter) for parameter in parameters)
    if kind is IndicatorKind.MACD and periods[0] >= periods[1]:
        raise ValueError(
            "MACD : la moyenne rapide doit être plus courte que la lente, ex. MACD:12:26:9."
        )
    return IndicatorSpec(kind, periods)


def _period(text: str) -> int:
    if not text.isdigit() or not MIN_PERIOD <= int(text) <= MAX_PERIOD:
        raise ValueError(
            f"Une période est un nombre entier de {MIN_PERIOD} à {MAX_PERIOD} bougies."
        )
    return int(text)


def _band_width(text: str) -> float:
    try:
        width = float(text)
    except ValueError as error:
        raise ValueError("La largeur des bandes est un nombre d'écarts-types, ex. 2.") from error
    if not MIN_BAND_WIDTH <= width <= MAX_BAND_WIDTH:
        raise ValueError(
            f"La largeur des bandes va de {MIN_BAND_WIDTH:g} à {MAX_BAND_WIDTH:g} écarts-types."
        )
    return width


def _example(kind: IndicatorKind) -> str:
    examples = {
        IndicatorKind.SMA: "SMA:20",
        IndicatorKind.EMA: "EMA:50",
        IndicatorKind.BOLLINGER: "BOLLINGER:20:2",
        IndicatorKind.RSI: "RSI:14",
        IndicatorKind.MACD: "MACD:12:26:9",
        IndicatorKind.ATR: "ATR:14",
    }
    return examples[kind]
