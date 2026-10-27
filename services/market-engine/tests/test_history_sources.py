"""Lecture des fichiers d'historique réel, sur des extraits fidèles aux fichiers téléchargés."""

import json
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import pytest

from app.services.history_sources import (
    parse_ecb_spot_rates,
    parse_treasury_par_yields,
    parse_yahoo_chart,
    treasury_maturity,
)

FIXTURES = Path(__file__).parent / "fixtures" / "history"


def test_a_yahoo_daily_chart_becomes_candles_dated_in_the_exchange_timezone() -> None:
    document = json.loads((FIXTURES / "yahoo-KO.json").read_text())

    candles = parse_yahoo_chart(document, Decimal("0.01"))

    # 1761658200 = mardi 28/10/2025 13:30 UTC = 09:30 à New York ; le 3e jour est incomplet.
    assert [candle.open_time for candle in candles] == [
        datetime(2025, 10, 28, tzinfo=UTC),
        datetime(2025, 10, 29, tzinfo=UTC),
    ]
    assert candles[0].open == Decimal("70.05")
    assert candles[0].high == Decimal("70.90")
    assert candles[0].close == Decimal("70.16")
    assert candles[1].low == Decimal("68.16")
    assert candles[0].volume == 12_730_500


@pytest.mark.parametrize(
    ("label", "maturity"),
    [("1 Mo", 1 / 12), ("1.5 Month", 0.125), ("6 Mo", 0.5), ("2 Yr", 2.0), ("30 Yr", 30.0)],
)
def test_treasury_column_labels_give_maturities_in_years(label: str, maturity: float) -> None:
    assert treasury_maturity(label) == pytest.approx(maturity)


def test_treasury_par_yields_are_read_per_day_in_decimal() -> None:
    curves = parse_treasury_par_yields((FIXTURES / "treasury-2022.csv").read_text())

    assert sorted(curves) == [date(2022, 12, 29), date(2022, 12, 30)]
    december_30 = dict(curves[date(2022, 12, 30)])
    assert len(december_30) == 13
    assert december_30[10.0] == pytest.approx(0.0388)
    assert december_30[1 / 12] == pytest.approx(0.0412)


def test_ecb_spot_rates_are_grouped_by_day() -> None:
    curves = parse_ecb_spot_rates((FIXTURES / "ecb-aaa-spot.csv").read_text())

    october_26 = curves[date(2026, 10, 26)]
    assert [maturity for maturity, _ in october_26] == [0.25, 1.0, 10.0]
    assert [rate for _, rate in october_26] == pytest.approx(
        [0.028, 0.028826178014, 0.033735503672]
    )
    assert [rate for _, rate in curves[date(2026, 10, 23)]] == pytest.approx([0.033694058329])
