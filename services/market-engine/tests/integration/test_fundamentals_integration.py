"""Fiche fondamentale sur une vraie base et un vrai Redis : instantané, ratios au cours, import."""

import json
import shutil
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, text

from app.api.dependencies import get_market_clock
from app.domain.bond_pricing import FixedRateBond, yield_to_maturity
from app.domain.official_curve import OfficialCurve
from app.domain.quote import DataSource, Quote, SessionStatistics
from app.services.fundamentals_import import import_fundamentals
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.quote_channels import latest_quote_key

AuthorizationHeader = Callable[..., dict[str, str]]
FIXTURES = Path(__file__).parents[1] / "fixtures" / "fundamentals"
SNAPSHOT_RETRIEVED_AT = "2026-10-28T01:51:18Z"
# Instantané élargi de la migration 0021 (étape 3) : la SEC relue le 29/10/2026
SEC_SNAPSHOT_RETRIEVED_AT = "2026-10-29T09:27:41Z"
QUOTE_TIME = datetime(2026, 10, 27, 14, tzinfo=UTC)


def route(symbol: str) -> str:
    return f"/api/v1/market/instruments/{symbol}/fundamentals"


def publish(
    redis: Redis,
    symbol: str,
    price: str,
    source: DataSource = DataSource.SIMULATED,
    quoted_at: datetime | None = None,
) -> None:
    """Dernière cotation, comme le fil des prix l'enregistre."""
    amount = Decimal(price)
    quote = Quote(
        symbol=symbol,
        price=amount,
        session=SessionStatistics(amount, amount, amount, amount, 0),
        sequence=1,
        generated_at=QUOTE_TIME,
        source=source,
        quoted_at=quoted_at,
    )
    redis.set(latest_quote_key(symbol), json.dumps(quote.to_message()))


def figures_by_metric(body: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """Les chiffres de la réponse JSON, par indicateur."""
    return {figure["metric"]: figure for figure in body["equity"]["figures"]}


@pytest.fixture(autouse=True)
def no_official_curve(database_engine: Engine) -> None:
    """Aucune courbe officielle au départ de chaque test : un autre module (l'import de
    l'historique) peut en avoir enregistré dans la base partagée."""
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM official_curves"))


@pytest.fixture
def quotes(redis_client: Redis) -> Redis:
    """Redis vidé avant chaque test : aucune cotation tant que le test n'en publie pas."""
    return redis_client


def test_coca_cola_accounts_and_ratios_at_the_current_price(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    publish(quotes, "KO", "70.00")

    response = api.get(route("KO"), headers=authorization())

    assert response.status_code == 200
    body = response.json()
    equity = body["equity"]
    assert body["assetClass"] == "EQUITY"
    assert equity["fiscalYear"] == 2025
    revenue = figures_by_metric(body)["REVENUE"]
    assert Decimal(revenue["value"]) == Decimal(47941000000)
    assert Decimal(revenue["previousValue"]) == Decimal(47061000000)
    assert revenue["growth"] == "0.0187"
    assert revenue["filingUrl"].startswith("https://www.sec.gov/Archives/edgar/data/21344/")
    assert figures_by_metric(body)["DIVIDEND_PER_SHARE"]["dividendBasis"] == "PAID"
    # 70 / 3,04 = 23,0263 ; 2,04 / 70 = 2,91 % ; (45 492 - 10 270) / 32 169 = 109,49 %
    assert equity["ratios"]["priceEarnings"] == "23.0263"
    assert equity["ratios"]["dividendYield"] == "0.0291"
    assert Decimal(equity["ratios"]["netDebt"]) == Decimal(35222000000)
    assert equity["ratios"]["gearing"] == "1.0949"
    assert equity["ratiosStatus"] == "COMPUTED"
    assert equity["price"] == {
        "value": "70.00",
        "currency": "USD",
        "source": "SIMULATED",
        "at": "2026-10-27T14:00:00Z",
    }
    sources = {source["code"]: source for source in body["sources"]}
    assert set(sources) == {"SEC_EDGAR", "SIMULATED"}
    assert sources["SEC_EDGAR"]["retrievedAt"] == SEC_SNAPSHOT_RETRIEVED_AT
    assert equity["isNewerReportExpected"] is False
    assert body["accountsUnavailableReason"] is None


def test_a_delayed_price_and_rate_are_dated_at_their_market_time_not_their_publication(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    # Cours de clôture de la veille, reçu du fournisseur (mode Réel différé) ce matin
    closed_at = datetime(2026, 10, 26, 20, 0, 2, tzinfo=UTC)
    publish(quotes, "TTE", "55.00", DataSource.REAL_DELAYED, quoted_at=closed_at)
    publish(quotes, "EURUSD", "1.1650", DataSource.REAL_DELAYED, quoted_at=closed_at)

    equity = api.get(route("TTE"), headers=authorization()).json()["equity"]

    assert equity["price"]["at"] == "2026-10-26T20:00:02Z"
    assert equity["conversion"]["at"] == "2026-10-26T20:00:02Z"


def test_earnings_in_dollars_are_converted_at_the_current_euro_dollar_rate(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    publish(quotes, "TTE", "55.00")
    publish(quotes, "EURUSD", "1.1650")

    equity = api.get(route("TTE"), headers=authorization()).json()["equity"]

    # BPA 5,78 USD / 1,1650 = 4,961 373 EUR ; 55 / 4,961 373 = 11,0856 ; dividende 3,40 EUR
    assert equity["ratios"]["priceEarnings"] == "11.0856"
    assert equity["ratios"]["dividendYield"] == "0.0618"
    assert equity["conversion"] == {
        "pairSymbol": "EURUSD",
        "baseCurrency": "EUR",
        "quoteCurrency": "USD",
        "rate": "1.1650",
        "at": "2026-10-27T14:00:00Z",
    }


def test_without_the_currency_pair_price_the_ratios_wait(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    publish(quotes, "TTE", "55.00")

    equity = api.get(route("TTE"), headers=authorization()).json()["equity"]

    assert equity["ratiosStatus"] == "NO_CONVERSION"
    assert equity["ratios"]["priceEarnings"] is None
    # L'endettement ne dépend pas du cours : (61 033 - 26 202) / 114 883 = 30,32 %
    assert equity["ratios"]["gearing"] == "0.3032"


def test_without_a_price_only_balance_sheet_ratios_are_given(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    equity = api.get(route("KO"), headers=authorization()).json()["equity"]

    assert equity["ratiosStatus"] == "NO_PRICE"
    assert equity["price"] is None
    assert equity["ratios"]["priceEarnings"] is None
    assert equity["ratios"]["gearing"] == "1.0949"


def test_a_replayed_price_is_not_compared_with_this_year_accounts(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    publish(quotes, "KO", "42.10", DataSource.HISTORICAL_REPLAY)

    equity = api.get(route("KO"), headers=authorization()).json()["equity"]

    assert equity["ratiosStatus"] == "REPLAY"
    assert equity["price"]["source"] == "HISTORICAL_REPLAY"
    assert equity["ratios"]["priceEarnings"] is None


def test_a_bank_is_read_through_its_leverage(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    publish(quotes, "JPM", "300.00")

    equity = api.get(route("JPM"), headers=authorization()).json()["equity"]

    assert equity["ratios"]["bankLeverage"] == "12.2087"
    assert equity["ratios"]["gearing"] is None
    assert figures_by_metric({"equity": equity})["DIVIDEND_PER_SHARE"]["dividendBasis"] == (
        "DECLARED"
    )


def test_a_currency_pair_compares_the_two_zones(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(route("EURUSD"), headers=authorization()).json()

    pair = body["currencyPair"]
    assert body["equity"] is None
    assert (pair["base"]["zone"], pair["quote"]["zone"]) == ("EA", "US")
    assert pair["base"]["policyRate"]["latest"]["value"] == 0.025
    assert pair["quote"]["inflation"]["latest"]["value"] == 0.03396548
    # 2,50 % - 3,875 % = -1,375 point ; 3,248577 % - 3,396548 % = -0,147971 point
    assert pair["policyRateDifferential"] == -0.01375
    assert pair["inflationDifferential"] == -0.00147971
    # Taux de la Fed : le mois en cours vient de la Fed de New York (étape 3, migration 0022)
    assert pair["quote"]["policyRate"]["latest"]["observedOn"] == "2026-10-27"
    assert {source["code"] for source in body["sources"]} == {"BIS_STATISTICS", "NY_FED_RATES"}


def test_a_bond_gives_its_yield_and_the_ratings_of_its_issuer(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    publish(quotes, "UST-2035", "94.437")

    body = api.get(route("UST-2035"), headers=authorization()).json()

    bond = body["bond"]
    assert (body["equity"], body["currencyPair"], body["commodity"]) == (None, None, None)
    assert bond["issuerCountry"] == "US"
    # Date du marché : celle de l'horloge des tests (27/10/2026)
    assert bond["settlement"] == "2026-10-27"
    terms = FixedRateBond(coupon_rate=0.0425, maturity=date(2035, 11, 15), coupon_frequency=2)
    assert bond["yieldToMaturity"] == yield_to_maturity(terms, date(2026, 10, 27), 94.437)
    # Sous le pair (94,437), l'obligation rapporte plus que son coupon de 4,25 %
    assert bond["yieldToMaturity"] > 0.0425
    assert bond["yearsToMaturity"] == pytest.approx(9.05, abs=0.01)
    assert [(r["agency"], r["rating"], r["outlook"]) for r in bond["ratings"]] == [
        ("SP_GLOBAL", "AA+", "STABLE"),
        ("MOODYS", "Aa1", "STABLE"),
        ("FITCH", "AA+", "STABLE"),
    ]
    assert bond["ratings"][2]["decidedOn"] == "2026-08-13"
    assert {source["code"] for source in body["sources"]} == {"CREDIT_RATINGS", "SIMULATED"}


def test_a_bond_priced_on_an_official_curve_names_it_with_its_dates(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis, database_engine: Engine
) -> None:
    retrieved_at = datetime(2026, 10, 29, 8, 0, tzinfo=UTC)
    OfficialCurveRepository(database_engine).save(
        [
            OfficialCurve(
                "BUNDESBANK_YIELD_CURVE", date(2026, 10, 28), 0.04, -0.012, 0.0, 2.5, retrieved_at
            ),
            OfficialCurve(
                "ECB_YIELD_CURVE", date(2026, 10, 27), 0.04, -0.012, 0.0, 2.5, retrieved_at
            ),
        ]
    )
    publish(
        quotes,
        "BUND-2035",
        "94.36",
        DataSource.COMPUTED_FROM_CURVE,
        datetime(2026, 10, 28, tzinfo=UTC),
    )

    bund = api.get(route("BUND-2035"), headers=authorization()).json()
    oat = api.get(route("OAT-2036"), headers=authorization()).json()["bond"]
    tunisian = api.get(route("TN-2033"), headers=authorization()).json()["bond"]

    curve = bund["bond"]["officialCurve"]
    assert curve["code"] == "BUNDESBANK_YIELD_CURVE"
    assert "Bundesbank" in curve["name"]
    assert curve["day"] == "2026-10-28"
    assert curve["retrievedAt"] == "2026-10-29T08:00:00Z"
    assert (curve["creditSpreadBps"], curve["isSpreadEstimated"]) == (0, False)
    assert bund["bond"]["price"]["source"] == "COMPUTED_FROM_CURVE"
    # La source de la courbe est citée avec sa licence, sous la fiche
    assert "BUNDESBANK_YIELD_CURVE" in {source["code"] for source in bund["sources"]}
    assert curve["creditSpreadSource"] is None
    assert (
        curve["method"] == "taux zéro de la Bundesbank, lissés par un ajustement de Nelson-Siegel"
    )
    # L'OAT est calculée sur la courbe AAA de la BCE, plus un écart tiré des taux de la BCE
    assert oat["officialCurve"]["code"] == "ECB_YIELD_CURVE"
    assert (oat["officialCurve"]["creditSpreadBps"], oat["officialCurve"]["isSpreadEstimated"]) == (
        97,
        True,
    )
    assert oat["officialCurve"]["creditSpreadSource"] == (
        "taux à 10 ans de 4,44 % moins celui de l'Allemagne, 3,473 %, "
        "BCE, statistiques de convergence, 09/2026"
    )
    # Le BTA tunisien n'a pas de courbe officielle : il reste simulé
    assert tunisian["officialCurve"] is None


def test_the_french_bond_shows_the_negative_outlook_of_moodys(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    bond = api.get(route("OAT-2036"), headers=authorization()).json()["bond"]

    moodys = bond["ratings"][1]
    assert (moodys["rating"], moodys["outlook"], moodys["decidedOn"]) == (
        "Aa3",
        "NEGATIVE",
        "2026-10-23",
    )
    assert moodys["sourceName"] == "Agence France Trésor"
    # Sans cours publié : ni prix ni rendement, mais les notes restent
    assert (bond["price"], bond["yieldToMaturity"]) == (None, None)


def test_during_a_replay_the_yield_is_computed_at_the_replayed_date(
    integration_app: FastAPI, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    replayed = datetime(2008, 10, 15, 15, tzinfo=UTC)
    integration_app.dependency_overrides[get_market_clock] = lambda: lambda: replayed
    publish(quotes, "UST-2035", "88.120", DataSource.HISTORICAL_REPLAY)

    with TestClient(integration_app) as client:
        bond = client.get(route("UST-2035"), headers=authorization()).json()["bond"]

    # Prix et échéance restante de la même époque : 27 ans avant 2035
    assert bond["settlement"] == "2008-10-15"
    assert bond["yearsToMaturity"] == pytest.approx(27.10, abs=0.01)
    terms = FixedRateBond(coupon_rate=0.0425, maturity=date(2035, 11, 15), coupon_frequency=2)
    assert bond["yieldToMaturity"] == yield_to_maturity(terms, date(2008, 10, 15), 88.120)


def test_a_commodity_lists_its_supply_and_demand_factors(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(route("CL"), headers=authorization()).json()

    factors = body["commodity"]["factors"]
    assert [factor["side"] for factor in factors] == ["SUPPLY", "SUPPLY", "STOCKS", "DEMAND"]
    assert factors[2]["title"] == "Stocks commerciaux américains"
    assert factors[2]["referenceUrl"] == "https://www.eia.gov/petroleum/supply/weekly/"
    assert factors[0]["priceEffect"].startswith("Quotas réduits")
    # Le dernier chiffre officiel de l'EIA (migration 0022) : stocks à la fin de la semaine
    [stocks] = body["commodity"]["reports"]
    assert (stocks["report"], stocks["periodEnd"]) == ("US_COMMERCIAL_CRUDE_STOCKS", "2026-10-23")
    assert Decimal(stocks["value"]) == Decimal("410.625")
    assert Decimal(stocks["previousValue"]) == Decimal("412.517")
    assert stocks["unit"] == "MILLION_BARRELS"
    assert {source["code"] for source in body["sources"]} == {"FLOORLIGHT_EDITORIAL", "EIA_WPSR"}


def test_a_commodity_without_official_report_lists_only_its_factors(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(route("GC"), headers=authorization()).json()

    assert body["commodity"]["reports"] == []
    assert {source["code"] for source in body["sources"]} == {"FLOORLIGHT_EDITORIAL"}


def test_a_pair_with_the_dinar_compares_the_united_states_and_tunisia(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    pair = api.get(route("USDTND"), headers=authorization()).json()["currencyPair"]

    # Zone Tunisie suivie depuis l'étape 3 (BCT, INS, Banque mondiale ; ADR-014 D5)
    assert (pair["base"]["zone"], pair["quote"]["zone"]) == ("US", "TN")
    assert pair["quote"]["policyRate"]["latest"]["value"] == 0.07
    assert pair["quote"]["policyRate"]["source"] == "BCT_INDICATORS"
    assert pair["quote"]["inflation"]["latest"]["value"] == 0.056
    # 3,875 % - 7,00 % = -3,125 points ; 3,396548 % - 5,6 % = -2,203452 points
    assert pair["policyRateDifferential"] == -0.03125
    assert pair["inflationDifferential"] == -0.02203452


def test_a_pair_with_a_zone_not_followed_says_so(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    pair = api.get(route("USDINR"), headers=authorization()).json()["currencyPair"]

    assert (pair["base"]["zone"], pair["quote"]["zone"]) == ("US", None)
    assert pair["quote"] == {"zone": None, "currency": "INR", "policyRate": None, "inflation": None}
    assert (pair["policyRateDifferential"], pair["inflationDifferential"]) == (None, None)


def test_the_tunisian_and_italian_bonds_show_their_ratings(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    tunisia = api.get(route("TN-2033"), headers=authorization()).json()["bond"]
    italy = api.get(route("BTP-2036"), headers=authorization()).json()["bond"]

    assert [(r["agency"], r["rating"]) for r in tunisia["ratings"]] == [
        ("MOODYS", "Caa1"),
        ("FITCH", "B-"),
    ]
    assert [(r["agency"], r["rating"], r["outlook"]) for r in italy["ratings"]] == [
        ("SP_GLOBAL", "BBB+", "POSITIVE"),
        ("MOODYS", "Baa2", "STABLE"),
        ("FITCH", "BBB+", "STABLE"),
    ]


def test_new_commodities_explain_their_factors(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    for symbol in ("BZ", "ZW", "ZC", "KC", "SB"):
        factors = api.get(route(symbol), headers=authorization()).json()["commodity"]["factors"]
        assert len(factors) >= 2, symbol


def test_a_foreign_company_filing_a_20f_has_its_accounts_converted_to_its_price_currency(
    api: TestClient, authorization: AuthorizationHeader, quotes: Redis
) -> None:
    # Infosys publie en dollars, cote en roupies à Bombay : BPA converti au cours USD/INR
    publish(quotes, "INFY", "1500.00")
    publish(quotes, "USDINR", "88.00")

    body = api.get(route("INFY"), headers=authorization()).json()

    equity = body["equity"]
    assert Decimal(figures_by_metric(body)["DILUTED_EPS"]["value"]) == Decimal("0.76")
    assert figures_by_metric(body)["DILUTED_EPS"]["periodEnd"] == "2025-03-31"
    # 0,76 USD * 88 = 66,88 INR ; 1 500 / 66,88 = 22,4282
    assert equity["ratios"]["priceEarnings"] == "22.4282"
    assert equity["conversion"]["pairSymbol"] == "USDINR"
    # Exercice clos le 31/03/2025 : le 20-F de l'exercice suivant est déjà dû (avant fin juillet)
    assert equity["isNewerReportExpected"] is True


def test_a_company_without_structured_accounts_says_why(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(route("SIE"), headers=authorization()).json()

    assert body["equity"] is None
    assert "filings.xbrl.org ne contient aucun dépôt allemand" in body["accountsUnavailableReason"]
    assert body["sources"] == []


def test_an_index_has_no_accounts_nor_coupon(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(route("SPX"), headers=authorization()).json()

    assert (body["equity"], body["bond"], body["currencyPair"], body["commodity"]) == (
        None,
        None,
        None,
        None,
    )
    assert body["sources"] == []


def test_an_unknown_symbol_is_not_found(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get(route("ZZZ"), headers=authorization())

    assert response.status_code == 404
    assert response.json()["code"] == "INSTRUMENT_NOT_FOUND"


def test_reading_the_sheet_requires_the_market_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(route("KO"), headers=authorization("portfolio:manage")).status_code == 403


@pytest.fixture
def restore_fundamentals(database_engine: Engine) -> Iterator[None]:
    """La base est partagée par tous les tests : l'instantané est remis après un import."""
    with database_engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM company_fundamentals")).mappings().all()
        dates = connection.execute(
            text(
                "SELECT code, retrieved_at FROM data_sources "
                "WHERE code IN ('SEC_EDGAR', 'ESEF_FILINGS')"
            )
        ).all()
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM company_fundamentals"))
        connection.execute(
            text(
                """
                INSERT INTO company_fundamentals (symbol, metric, fiscal_year, period_end, value,
                    currency, dividend_basis, concepts, source, filing_url)
                VALUES (:symbol, :metric, :fiscal_year, :period_end, :value, :currency,
                    :dividend_basis, :concepts, :source, :filing_url)
                """
            ),
            [dict(row) for row in rows],
        )
        for code, retrieved_at in dates:
            connection.execute(
                text("UPDATE data_sources SET retrieved_at = :at WHERE code = :code"),
                {"at": retrieved_at, "code": code},
            )


@pytest.mark.usefixtures("restore_fundamentals")
def test_importing_the_retrieved_reports_gives_the_snapshot_back(
    database_engine: Engine, tmp_path: Path
) -> None:
    def stored() -> list[tuple[object, ...]]:
        with database_engine.connect() as connection:
            return [
                tuple(row)
                for row in connection.execute(
                    text("SELECT * FROM company_fundamentals ORDER BY symbol, metric, fiscal_year")
                )
            ]

    snapshot = stored()
    shutil.copytree(FIXTURES, tmp_path, dirs_exist_ok=True)

    report = import_fundamentals(database_engine, tmp_path, datetime(2026, 10, 28, 2, tzinfo=UTC))

    # Les extraits des rapports : l'import redonne exactement les migrations 0007 et 0021
    assert stored() == snapshot
    assert report.figures == {
        "KO": 14,
        "JPM": 12,
        "IBM": 14,
        "AAPL": 14,
        "ASML": 14,
        "7203": 12,
        "TTE": 13,
        "SAN": 14,
        "AIR": 13,
        "MC": 13,
    }
    # Sociétés sans extrait : leurs chiffres de l'instantané restent en place
    assert report.missing == [
        "AMZN",
        "MSFT",
        "CAT",
        "JNJ",
        "XOM",
        "SAP",
        "9988",
        "INFY",
        "6758",
        "2330",
        "PETR4",
        "VALE3",
    ]


def test_every_bond_above_its_curve_says_where_its_spread_comes_from(
    database_engine: Engine,
) -> None:
    """Règle d'or 19 : un écart de crédit vient d'une donnée officielle, jamais d'un réglage."""
    with database_engine.connect() as connection:
        without_source = connection.execute(
            text(
                """
                SELECT symbol FROM instruments
                WHERE asset_class = 'BOND'
                  AND (attributes ->> 'creditSpreadBps')::int <> 0
                  AND NOT attributes ? 'creditSpreadSource'
                """
            )
        ).all()
    assert without_source == []
