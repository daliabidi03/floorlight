"""Écriture des indicateurs demandés (« SMA:20 ») : lecture, panneau, bougies de chauffe."""

import pytest

from app.domain.indicator_specs import IndicatorKind, IndicatorPane, parse_spec


@pytest.mark.parametrize(
    ("text", "normalized", "pane", "warm_up"),
    [
        ("sma:20", "SMA:20", IndicatorPane.PRICE, 19),  # 20 bougies : 19 de plus que la première
        ("EMA:50", "EMA:50", IndicatorPane.PRICE, 150),  # 3 x 50 pour oublier le départ
        ("BOLLINGER:20:2", "BOLLINGER:20:2", IndicatorPane.PRICE, 19),
        ("BOLLINGER:20:2.5", "BOLLINGER:20:2.5", IndicatorPane.PRICE, 19),
        ("RSI:14", "RSI:14", IndicatorPane.OWN, 42),
        ("MACD:12:26:9", "MACD:12:26:9", IndicatorPane.OWN, 87),  # 3 x 26 + 9
        ("ATR:14", "ATR:14", IndicatorPane.OWN, 42),
    ],
)
def test_a_well_written_indicator_is_read(
    text: str, normalized: str, pane: IndicatorPane, warm_up: int
) -> None:
    spec = parse_spec(text)

    assert spec.text == normalized
    assert spec.pane is pane
    assert spec.warm_up == warm_up


def test_macd_keeps_its_three_periods() -> None:
    spec = parse_spec("MACD:12:26:9")

    assert (spec.kind, spec.periods) == (IndicatorKind.MACD, (12, 26, 9))


@pytest.mark.parametrize(
    ("text", "message"),
    [
        ("VWAP:20", "Indicateur inconnu : VWAP"),
        ("SMA", "SMA attend 1 paramètre(s), ex. SMA:20."),
        ("RSI:1", "Une période est un nombre entier de 2 à 400 bougies."),
        ("EMA:vingt", "Une période est un nombre entier de 2 à 400 bougies."),
        ("MACD:26:12:9", "la moyenne rapide doit être plus courte que la lente"),
        ("BOLLINGER:20:9", "La largeur des bandes va de 0.5 à 4 écarts-types."),
        ("BOLLINGER:20:large", "La largeur des bandes est un nombre d'écarts-types, ex. 2."),
    ],
)
def test_a_badly_written_indicator_is_explained_in_french(text: str, message: str) -> None:
    with pytest.raises(ValueError, match=message.replace("(", r"\(").replace(")", r"\)")):
        parse_spec(text)
