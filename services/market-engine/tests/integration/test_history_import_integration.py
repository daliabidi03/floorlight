"""Import de l'historique réel sur une vraie base : il remplace le synthétique, sources citées."""

import json
import shutil
from collections.abc import Callable
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.commands.import_history import summary
from app.domain.bond_pricing import FixedRateBond
from app.domain.candles import CandleSeries, Timeframe
from app.domain.correlation_estimate import CorrelationEstimate
from app.domain.history_cleaning import Correction
from app.domain.official_curve import bond_clean_price
from app.domain.price_models import nelson_siegel_yield
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.correlation_repository import CorrelationRepository
from app.services.history_import import ImportReport, import_history
from app.services.history_service import ensure_history
from app.services.official_curve_repository import OfficialCurveRepository

AuthorizationHeader = Callable[..., dict[str, str]]
FIXTURES = Path(__file__).parents[1] / "fixtures" / "history"
# Téléchargé le 30/12/2022 au soir : la journée du 30 n'est pas finie, elle est écartée.
RETRIEVED_AT = "2022-12-30T18:00:00Z"
ECB_TENORS = {"SR_3M": 1.9, "SR_1Y": 2.6, "SR_2Y": 2.7, "SR_5Y": 2.6, "SR_10Y": 2.6}
# Bundesbank, titres fédéraux : un peu sous la courbe AAA de la BCE (le Bund en est la référence)
BUNDESBANK_TENORS = {"R01XX": 2.5, "R02XX": 2.6, "R05XX": 2.5, "R10XX": 2.5, "R30XX": 2.4}


def yahoo_chart(timezone: str, rows: list[tuple[int, float, float, float, float]]) -> str:
    """Graphique journalier au format Yahoo : (horodatage, ouverture, haut, bas, clôture)."""
    return json.dumps(
        {
            "chart": {
                "result": [
                    {
                        "meta": {"exchangeTimezoneName": timezone},
                        "timestamp": [row[0] for row in rows],
                        "indicators": {
                            "quote": [
                                {
                                    "open": [row[1] for row in rows],
                                    "high": [row[2] for row in rows],
                                    "low": [row[3] for row in rows],
                                    "close": [row[4] for row in rows],
                                    "volume": [1_000_000 for _ in rows],
                                }
                            ]
                        },
                    }
                ]
            }
        }
    )


def ecb_csv(days: list[str]) -> str:
    header = "KEY,FREQ,REF_AREA,CURRENCY,PROVIDER_FM,INSTRUMENT_FM,PROVIDER_FM_ID,"
    header += "DATA_TYPE_FM,TIME_PERIOD,OBS_VALUE"
    lines = [header]
    for day in days:
        for tenor, rate in ECB_TENORS.items():
            key = f"YC.B.U2.EUR.4F.G_N_A.SV_C_YM.{tenor}"
            lines.append(f"{key},B,U2,EUR,4F,G_N_A,SV_C_YM,{tenor},{day},{rate}")
    return "\n".join(lines) + "\n"


def bundesbank_csv(days: list[str]) -> str:
    """Le format « long » de l'API de la Bundesbank (en-tête Accept: text/csv), réduit aux
    colonnes lues, avec sa marque d'ordre des octets."""
    lines = ["\ufeffBBK_SEIS_MATURITY;TIME_PERIOD;OBS_VALUE"]
    for day in days:
        for tenor, rate in BUNDESBANK_TENORS.items():
            lines.append(f"{tenor};{day};{rate}")
    return "\n".join(lines) + "\n"


@pytest.fixture(scope="module")
def downloaded(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Un petit dossier téléchargé : Airbus, GBP/USD, Trésor américain, BCE et Bundesbank."""
    folder = tmp_path_factory.mktemp("market-history")
    (folder / "manifest.json").write_text(json.dumps({"retrievedAt": RETRIEVED_AT, "files": []}))
    (folder / "yahoo").mkdir()
    # 08:00 UTC = 09:00 à Paris, les 28, 29 et 30/12/2022
    (folder / "yahoo" / "AIR.json").write_text(
        yahoo_chart(
            "Europe/Paris",
            [
                (1672214400, 110.0, 111.5, 109.2, 111.0),
                (1672300800, 111.0, 112.4, 110.6, 112.1),
                (1672387200, 112.1, 112.9, 110.8, 111.0),
            ],
        )
    )
    # Les 27 et 29/12, ouverture = clôture alors que le cours a bougé : clôtures à reconstruire.
    # Celle du 29 l'est avec l'ouverture du 30, journée du téléchargement ensuite écartée.
    (folder / "yahoo" / "GBPUSD.json").write_text(
        yahoo_chart(
            "Europe/London",
            [
                (1672099200, 1.2030, 1.2080, 1.2010, 1.2030),
                (1672185600, 1.2045, 1.2070, 1.1990, 1.2020),
                (1672272000, 1.2020, 1.2090, 1.2000, 1.2020),
                (1672358400, 1.2055, 1.2060, 1.2040, 1.2050),
            ],
        )
    )
    (folder / "us-treasury").mkdir()
    shutil.copy(FIXTURES / "treasury-2022.csv", folder / "us-treasury" / "par-yields-2022.csv")
    (folder / "ecb").mkdir()
    (folder / "ecb" / "aaa-spot-rates.csv").write_text(ecb_csv(["2022-12-28", "2022-12-29"]))
    (folder / "bundesbank").mkdir()
    (folder / "bundesbank" / "zero-yields.csv").write_text(
        bundesbank_csv(["2022-12-28", "2022-12-29"]), encoding="utf-8"
    )
    return folder


@pytest.fixture(scope="module")
def report(database_engine: Engine, downloaded: Path) -> ImportReport:
    ensure_history(database_engine, date(2026, 10, 27))  # historique synthétique de départ
    return import_history(database_engine, downloaded)


def history(engine: Engine, symbol: str) -> list[tuple[date, Decimal, str]]:
    stored = CandleRepository(engine).load(symbol, Timeframe.D1, [CandleSeries.HISTORICAL], 2000)
    return [(item.candle.open_time.date(), item.candle.close, item.source) for item in stored]


def test_real_daily_candles_replace_the_synthetic_history(
    report: ImportReport, database_engine: Engine
) -> None:
    assert history(database_engine, "AIR") == [
        (date(2022, 12, 28), Decimal("111.00"), "YAHOO_FINANCE"),
        (date(2022, 12, 29), Decimal("112.10"), "YAHOO_FINANCE"),
    ]
    assert report.series["AIR"].days == 2
    # Sans fichier téléchargé, l'historique synthétique est gardé et signalé.
    assert "KO" in report.missing
    assert {source for *_, source in history(database_engine, "KO")} == {"SYNTHETIC"}


def test_currency_corrections_are_applied_and_reported(
    report: ImportReport, database_engine: Engine
) -> None:
    assert report.corrections["GBPUSD"] == [
        Correction(date(2022, 12, 27), "clôture reconstruite"),
        Correction(date(2022, 12, 29), "clôture reconstruite"),
    ]
    assert history(database_engine, "GBPUSD") == [
        (date(2022, 12, 27), Decimal("1.2045"), "YAHOO_FINANCE"),  # ouverture du 28/12
        (date(2022, 12, 28), Decimal("1.2020"), "YAHOO_FINANCE"),
        (date(2022, 12, 29), Decimal("1.2055"), "YAHOO_FINANCE"),  # ouverture du 30/12
    ]


def test_bonds_are_priced_on_the_real_curve_of_each_day(
    report: ImportReport, database_engine: Engine
) -> None:
    # Courbe du 30/12 gardée (un taux publié est définitif), mais pas la bougie du 30/12.
    assert {curve: curves.days for curve, curves in report.curves.items()} == {
        "US_TREASURY": 2,
        "ECB_YIELD_CURVE": 2,
        "BUNDESBANK_YIELD_CURVE": 2,
    }
    with database_engine.connect() as connection:
        curve = connection.execute(
            text(
                """
                SELECT level, slope, curvature, decay_time FROM yield_curves
                WHERE currency = 'USD' AND curve_date = '2022-12-29'
                """
            )
        ).one()
    # Taux au pair du Trésor le 29/12/2022 à 10 ans : 3,83 % ; l'ajustement passe tout près.
    assert nelson_siegel_yield(10, *curve) == pytest.approx(0.0383, abs=0.0015)
    us_bond = history(database_engine, "UST-2028")
    assert [(day, source) for day, _, source in us_bond] == [
        (date(2022, 12, 29), "COMPUTED_FROM_CURVE")
    ]
    # Coupon 3,75 %, taux à 5-6 ans proches de 3,9-4 % : un prix un peu sous le pair.
    assert Decimal(95) < us_bond[0][1] < Decimal(100)
    assert len(history(database_engine, "BUND-2035")) == 2


def test_every_official_curve_is_kept_with_its_retrieval_date(
    report: ImportReport, database_engine: Engine
) -> None:
    latest = OfficialCurveRepository(database_engine).latest("BUNDESBANK_YIELD_CURVE")
    assert [curve.day for curve in latest] == [date(2022, 12, 29), date(2022, 12, 28)]
    assert latest[0].retrieved_at == datetime(2022, 12, 30, 18, tzinfo=UTC)
    # Taux de la Bundesbank à 10 ans le 29/12 : 2,5 % ; l'ajustement passe tout près.
    assert latest[0].zero_rate(10) == pytest.approx(0.025, abs=0.001)


def test_the_bund_is_priced_on_the_bundesbank_curve_and_the_oat_on_the_ecb_curve(
    report: ImportReport, database_engine: Engine
) -> None:
    curves = OfficialCurveRepository(database_engine)
    catalogue = CatalogueRepository(database_engine)

    def expected(symbol: str, curve: str) -> float:
        instrument = catalogue.find_instrument(symbol)
        assert instrument is not None
        latest = curves.latest(curve)[0]  # 29/12/2022
        spread = float(str(instrument.attributes.get("creditSpreadBps", 0)))
        return bond_clean_price(
            latest, FixedRateBond.from_attributes(instrument.attributes), spread
        )

    bund = history(database_engine, "BUND-2035")
    oat = history(database_engine, "OAT-2036")
    # Le prix du 29/12, au pas de 0,01 près : Bund sur la Bundesbank, OAT sur la BCE + 97 points
    assert float(bund[-1][1]) == pytest.approx(
        expected("BUND-2035", "BUNDESBANK_YIELD_CURVE"), abs=0.01
    )
    assert float(oat[-1][1]) == pytest.approx(expected("OAT-2036", "ECB_YIELD_CURVE"), abs=0.01)
    assert {source for *_, source in bund + oat} == {"COMPUTED_FROM_CURVE"}


def test_each_source_records_when_it_was_retrieved(
    report: ImportReport,
    api: TestClient,
    authorization: AuthorizationHeader,
) -> None:
    body = api.get(
        "/api/v1/market/instruments/AIR/candles",
        params={"timeframe": "D1", "limit": 2},
        headers=authorization(),
    ).json()

    sources = {source["code"]: source for source in body["sources"]}
    assert sources["YAHOO_FINANCE"]["retrievedAt"] == "2022-12-30T18:00:00Z"
    assert "usage personnel" in sources["YAHOO_FINANCE"]["licence"]


def test_too_short_a_history_keeps_the_default_correlations(report: ImportReport) -> None:
    assert report.correlation is None
    text_summary = summary(report)
    assert "AIR        28/12/2022 → 29/12/2022      2 jours  (YAHOO_FINANCE)" in text_summary
    assert "Corrigé, GBPUSD : clôture reconstruite (27/12/2022, 29/12/2022)" in text_summary
    assert "Corrélations : non estimées" in text_summary


def test_only_the_latest_correlation_estimate_is_active(database_engine: Engine) -> None:
    repository = CorrelationRepository(database_engine)
    first = CorrelationEstimate(
        ["A", "B"], np.array([[1.0, 0.3], [0.3, 1.0]]), date(2024, 1, 2), date(2025, 12, 31), 500
    )
    second = CorrelationEstimate(
        ["A", "B"],
        np.array([[1.0, 0.123456789], [0.123456789, 1.0]]),
        date(2024, 10, 4),
        date(2026, 10, 26),
        504,
    )

    repository.save_active(first)
    repository.save_active(second)

    active = repository.active()
    assert active is not None
    assert active.observations == 504
    np.testing.assert_array_equal(active.matrix, second.matrix)  # relue sans arrondi
    with database_engine.connect() as connection:
        actives = connection.execute(
            text("SELECT count(*) FROM correlation_matrices WHERE is_active")
        ).scalar_one()
    assert actives == 1
