"""Lecture des fichiers d'historique réel, sur des extraits fidèles aux fichiers téléchargés."""

import json
from datetime import UTC, date, datetime, time
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest

from app.services.history_sources import (
    parse_bundesbank_yields,
    parse_ecb_spot_rates,
    parse_treasury_par_yields,
    parse_yahoo_chart,
    treasury_maturity,
)

FIXTURES = Path(__file__).parent / "fixtures" / "history"


def test_a_yahoo_daily_chart_becomes_candles_dated_by_trading_day() -> None:
    document = json.loads((FIXTURES / "yahoo-KO.json").read_text())

    candles = parse_yahoo_chart(document, Decimal("0.01"), ZoneInfo("America/New_York"), time(0))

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


def cme_chart(timestamps: list[int]) -> dict[str, object]:
    """Graphique journalier Yahoo d'un contrat du CME : bougies datées de 00:00 à New York."""
    size = len(timestamps)
    return {
        "chart": {
            "result": [
                {
                    "meta": {"exchangeTimezoneName": "America/New_York"},
                    "timestamp": timestamps,
                    "indicators": {
                        "quote": [
                            {
                                "open": [101.29, 100.17][:size],
                                "high": [102.82, 101.32][:size],
                                "low": [99.44, 99.75][:size],
                                "close": [99.90, 101.16][:size],
                                "volume": [266519, 14033][:size],
                            }
                        ]
                    },
                }
            ]
        }
    }


def test_the_evening_session_of_a_cme_contract_belongs_to_the_next_trading_day() -> None:
    # Pétrole WTI téléchargé le 28/10/2026 à 01:53 UTC : la bougie du 27/10 (00:00 à New York),
    # puis la séance en cours, rouverte à 17:00 à Chicago et horodatée 27/10 21:53 à New York.
    # Datées au jour civil, les deux tombaient le 27/10 : doublon, import interrompu (constaté).
    document = cme_chart([1793073600, 1793152409])

    candles = parse_yahoo_chart(document, Decimal("0.01"), ZoneInfo("America/Chicago"), time(17, 0))

    assert [candle.open_time for candle in candles] == [
        datetime(2026, 10, 27, tzinfo=UTC),
        datetime(2026, 10, 28, tzinfo=UTC),
    ]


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


def test_bundesbank_zero_yields_skip_days_without_value() -> None:
    curves = parse_bundesbank_yields((FIXTURES / "bundesbank-zero-yields.csv").read_text())

    # Samedi 24/10 : « . » pour chaque maturité, pas de courbe ce jour-là
    assert sorted(curves) == [date(2026, 10, 27), date(2026, 10, 28)]
    october_28 = curves[date(2026, 10, 28)]
    assert [maturity for maturity, _ in october_28] == [1.0, 10.0, 30.0]
    assert [rate for _, rate in october_28] == pytest.approx([0.0295, 0.0343, 0.0377])


def test_a_chart_in_us_cents_is_converted_to_dollars_then_rounded_to_the_tick() -> None:
    # Blé coté en cents par boisseau (USX) : 101,29 cents = 1,0129 USD, arrondi au pas de
    # 0,0025 USD (un quart de cent) = 1,0125 ; 99,44 cents = 0,9944 USD → 0,9950 ;
    # 99,90 cents = 0,9990 USD, soit 399,6 quarts de cent → 400 quarts = 1,0000
    document = cme_chart([1793073600])

    [candle] = parse_yahoo_chart(
        document, Decimal("0.0025"), ZoneInfo("America/Chicago"), time(19, 0), Decimal("0.01")
    )

    assert candle.open == Decimal("1.0125")
    assert candle.low == Decimal("0.9950")
    assert candle.close == Decimal("1.0000")
