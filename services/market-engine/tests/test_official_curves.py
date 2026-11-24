"""Courbes de taux officielles (étape 3) : relevé des trois sources, et prix des obligations
calculés sur la dernière courbe enregistrée."""

from collections.abc import Callable, Sequence
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import httpx2
import pytest

from app.domain.bond_pricing import FixedRateBond
from app.domain.instrument import AssetClass, Instrument
from app.domain.official_curve import OfficialCurve, bond_clean_price, spread_source_text
from app.services.market_data_provider import ProviderUnavailableError
from app.services.official_curve_collector import OfficialCurveCollector
from app.services.official_curve_provider import CURVE_PRICE_TIME, OfficialCurveProvider
from app.services.official_curve_repository import OfficialCurveRepository

FIXTURES = Path(__file__).parent / "fixtures" / "history"
NOW = datetime(2022, 12, 30, 21, 0, tzinfo=UTC)

ECB_CSV = "KEY,TIME_PERIOD,OBS_VALUE\n" + "".join(
    f"YC.B.U2.EUR.4F.G_N_A.SV_C_YM.SR_{tenor},{day},{rate}\n"
    for day in ("2022-12-28", "2022-12-29")
    for tenor, rate in (("3M", 1.9), ("1Y", 2.6), ("2Y", 2.7), ("5Y", 2.6), ("10Y", 2.6))
)
BUNDESBANK_CSV = "﻿BBK_SEIS_MATURITY;TIME_PERIOD;OBS_VALUE\n" + "".join(
    f"{tenor};2022-12-29;{rate}\n"
    for tenor, rate in (("R01XX", 2.5), ("R02XX", 2.6), ("R05XX", 2.5), ("R10XX", 2.5))
)


class MemoryCurves(OfficialCurveRepository):
    """Le dépôt des courbes, en mémoire."""

    def __init__(self, known: Sequence[OfficialCurve] = ()) -> None:
        self.stored = {(curve.curve, curve.day): curve for curve in known}

    def save(self, curves: Sequence[OfficialCurve]) -> None:
        self.stored.update({(curve.curve, curve.day): curve for curve in curves})

    def latest(self, curve: str, count: int = 2) -> list[OfficialCurve]:
        found = sorted(
            (stored for (code, _), stored in self.stored.items() if code == curve),
            key=lambda stored: stored.day,
            reverse=True,
        )
        return found[:count]


def serve(failing_host: str | None = None) -> tuple[httpx2.Client, list[httpx2.Request]]:
    received: list[httpx2.Request] = []

    def answer(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        if request.url.host == failing_host:
            return httpx2.Response(503)
        if "treasury" in request.url.host:
            return httpx2.Response(200, text=(FIXTURES / "treasury-2022.csv").read_text())
        if "ecb" in request.url.host:
            return httpx2.Response(200, text=ECB_CSV)
        return httpx2.Response(200, content=BUNDESBANK_CSV.encode("utf-8"))

    return httpx2.Client(transport=httpx2.MockTransport(answer)), received


def collector(
    curves: MemoryCurves, failing_host: str | None = None
) -> tuple[OfficialCurveCollector, list[httpx2.Request]]:
    client, received = serve(failing_host)
    return OfficialCurveCollector(client, curves, lambda: NOW), received


def test_each_source_is_read_fitted_and_kept_with_its_retrieval_time() -> None:
    curves = MemoryCurves()

    report = collector(curves)[0].collect()

    assert report.failures == {}
    assert report.saved == {
        "US_TREASURY": [date(2022, 12, 29), date(2022, 12, 30)],
        "ECB_YIELD_CURVE": [date(2022, 12, 28), date(2022, 12, 29)],
        "BUNDESBANK_YIELD_CURVE": [date(2022, 12, 29)],
    }
    latest = curves.latest("BUNDESBANK_YIELD_CURVE")[0]
    assert latest.retrieved_at == NOW
    # Bundesbank à 10 ans le 29/12 : 2,5 % ; l'ajustement passe tout près
    assert latest.zero_rate(10) == pytest.approx(0.025, abs=0.001)
    # Trésor : 3,88 % à 10 ans le 30/12/2022
    assert curves.latest("US_TREASURY")[0].zero_rate(10) == pytest.approx(0.0388, abs=0.0015)


def test_the_scale_of_the_known_history_is_kept() -> None:
    known = OfficialCurve("ECB_YIELD_CURVE", date(2022, 12, 27), 0.03, -0.01, 0.0, 2.75, NOW)
    curves = MemoryCurves([known])

    collector(curves)[0].collect()

    # Même échelle τ que l'historique : des facteurs comparables d'un jour à l'autre (F-MKT-04)
    assert {curve.decay_time for curve in curves.latest("ECB_YIELD_CURVE", 3)} == {2.75}


def test_a_source_that_does_not_answer_leaves_the_others_and_its_known_curves() -> None:
    known = OfficialCurve("ECB_YIELD_CURVE", date(2022, 12, 27), 0.03, -0.01, 0.0, 2.75, NOW)
    curves = MemoryCurves([known])
    the_collector, received = collector(curves, failing_host="data-api.ecb.europa.eu")

    report = the_collector.collect()

    assert report.failures == {"ECB_YIELD_CURVE": "HTTPStatusError"}
    assert curves.latest("ECB_YIELD_CURVE") == [known]
    assert "US_TREASURY" in report.saved and "BUNDESBANK_YIELD_CURVE" in report.saved
    # Une question par source et par relevé : les serveurs publics ne sont pas sollicités plus
    assert len(received) == 3
    bundesbank = received[-1]
    assert bundesbank.headers["Accept"] == "text/csv"
    assert bundesbank.url.params["lastNObservations"] == "8"


# --- Prix des obligations calculés sur la courbe ----------------------------------------------

BUND = Instrument(
    symbol="BUND-2035",
    name="Bund Allemagne 2,60 % 2035",
    asset_class=AssetClass.BOND,
    market_code="BONDS_EUR",
    currency="EUR",
    tick_size=Decimal("0.01"),
    lot_size=Decimal(1),
    description="Obligation de l'État fédéral allemand",
    attributes={
        "couponRate": "0.026",
        "maturityDate": "2035-08-15",
        "couponFrequency": 1,
        "creditSpreadBps": 0,
        "officialCurve": "BUNDESBANK_YIELD_CURVE",
    },
)
TODAY_CURVE = OfficialCurve(
    "BUNDESBANK_YIELD_CURVE", date(2026, 10, 28), 0.04, -0.012, 0.0, 2.5, NOW
)
YESTERDAY_CURVE = OfficialCurve(
    "BUNDESBANK_YIELD_CURVE", date(2026, 10, 27), 0.041, -0.012, 0.0, 2.5, NOW
)


def provider(
    known: Sequence[OfficialCurve], find: Callable[[str], Instrument | None] = lambda _: BUND
) -> OfficialCurveProvider:
    return OfficialCurveProvider(MemoryCurves(known), find)


def test_a_bond_is_priced_on_the_latest_official_curve_and_the_day_before_closes() -> None:
    quote = provider([TODAY_CURVE, YESTERDAY_CURVE]).latest_quote("BUND-2035")

    bond = FixedRateBond.from_attributes(BUND.attributes)
    assert float(quote.price) == pytest.approx(bond_clean_price(TODAY_CURVE, bond, 0), abs=1e-6)
    assert float(quote.previous_close) == pytest.approx(
        bond_clean_price(YESTERDAY_CURVE, bond, 0), abs=1e-6
    )
    # Taux plus haut la veille : prix plus bas la veille
    assert quote.previous_close < quote.price
    # Une courbe vaut pour sa journée : le prix est daté de ce jour-là, sans volume
    # Midi UTC : le jour de la courbe sur toutes les places (AUD-05)
    assert quote.quoted_at == datetime(2026, 10, 28, 12, tzinfo=UTC)
    assert quote.volume == 0


def test_a_single_known_curve_is_its_own_previous_close() -> None:
    quote = provider([TODAY_CURVE]).latest_quote("BUND-2035")

    assert quote.previous_close == quote.price


def test_without_any_curve_or_curve_link_the_provider_does_not_answer() -> None:
    with pytest.raises(ProviderUnavailableError, match="aucune courbe BUNDESBANK_YIELD_CURVE"):
        provider([]).latest_quote("BUND-2035")
    with pytest.raises(ProviderUnavailableError, match="aucune courbe officielle associée"):
        provider([TODAY_CURVE], lambda _: None).latest_quote("TN-2033")


def test_the_spread_source_is_written_in_french() -> None:
    assert spread_source_text(4.44, 3.473, "2026-09") == (
        "taux à 10 ans de 4,44 % moins celui de l'Allemagne, 3,473 %, "
        "BCE, statistiques de convergence, 09/2026"
    )


def test_a_monday_curve_dates_the_bond_on_monday_in_new_york_and_never_on_a_weekend() -> None:
    # AUD-05 : à minuit UTC, la courbe du lundi 23/11/2026 donnait une bougie du dimanche 22/11
    from datetime import date as calendar_day
    from datetime import time as day_time
    from zoneinfo import ZoneInfo

    from app.domain.candles import trading_date

    monday = calendar_day(2026, 11, 23)
    for day in (monday, calendar_day(2026, 11, 20)):
        quoted_at = datetime.combine(day, CURVE_PRICE_TIME, tzinfo=UTC)
        for place in ("America/New_York", "Europe/Paris", "Africa/Tunis", "Asia/Tokyo"):
            dated = trading_date(quoted_at, ZoneInfo(place), day_time(0))
            assert dated == day
            assert dated.weekday() < 5
