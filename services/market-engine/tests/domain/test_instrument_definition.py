"""Instruments ajoutés par l'administrateur : place, devise, caractéristiques, modèle de départ."""

from dataclasses import replace
from datetime import date
from decimal import Decimal

import pytest

from app.domain.instrument import AssetClass
from app.domain.instrument_definition import (
    InstrumentTerms,
    NewInstrument,
    attributes_of,
    currency_of,
    instrument_problem,
    starting_model,
)
from app.domain.model_parameters import INSTRUMENT_PARAMETERS, SimulationModel, check_parameters
from app.domain.sector_taxonomy import Sector

TODAY = date(2026, 10, 28)
NESTLE = NewInstrument(
    symbol="NESN",
    name="Nestlé",
    asset_class=AssetClass.EQUITY,
    market_code="EURONEXT_PARIS",
    tick_size=Decimal("0.01"),
    lot_size=Decimal(1),
    description="Action : une part du capital de l'entreprise, cotée en bourse.",
    history_symbol=None,
    terms=InstrumentTerms(sector=Sector.CONSUMER_STAPLES),
)
BUND_2030 = NewInstrument(
    symbol="BUND-2030",
    name="Bund Allemagne 2,50 % 2030",
    asset_class=AssetClass.BOND,
    market_code="BONDS_EUR",
    tick_size=Decimal("0.001"),
    lot_size=Decimal(1),
    description="Obligation d'État.",
    history_symbol=None,
    terms=InstrumentTerms(
        issuer="République fédérale d'Allemagne",
        issuer_country="DE",
        coupon_rate=Decimal("0.025"),
        maturity_date=date(2030, 8, 15),
        coupon_frequency=1,
        credit_spread_bps=0,
    ),
)
GBPJPY = NewInstrument(
    symbol="GBPJPY",
    name="Livre sterling / Yen",
    asset_class=AssetClass.FOREX,
    market_code="FOREX",
    tick_size=Decimal("0.001"),
    lot_size=Decimal(1),
    description="Paire de devises.",
    history_symbol="GBPJPY=X",
    terms=InstrumentTerms(base_currency="GBP", quote_currency="JPY"),
)


def test_the_market_gives_the_currency_and_a_pair_is_quoted_in_its_second_currency() -> None:
    assert currency_of(NESTLE) == "EUR"
    assert currency_of(replace(NESTLE, market_code="NYSE")) == "USD"
    assert currency_of(BUND_2030) == "EUR"
    assert currency_of(GBPJPY) == "JPY"


def test_complete_instruments_of_every_class_are_accepted() -> None:
    assert instrument_problem(NESTLE, TODAY) is None
    assert instrument_problem(BUND_2030, TODAY) is None
    assert instrument_problem(GBPJPY, TODAY) is None


@pytest.mark.parametrize(
    ("instrument", "code"),
    [
        (replace(NESTLE, market_code="CME_GLOBEX"), "MARKET_NOT_FOR_CLASS"),
        (replace(NESTLE, terms=InstrumentTerms()), "TERMS_INCOMPLETE"),
        (replace(GBPJPY, symbol="JPYGBP"), "PAIR_SYMBOL"),
        (
            replace(GBPJPY, terms=InstrumentTerms(base_currency="GBP", quote_currency="GBP")),
            "PAIR_CURRENCIES",
        ),
        (
            replace(BUND_2030, terms=replace(BUND_2030.terms, maturity_date=date(2026, 1, 1))),
            "BOND_TERMS",
        ),
        (
            replace(BUND_2030, terms=replace(BUND_2030.terms, coupon_rate=Decimal("0.25"))),
            "BOND_TERMS",
        ),
        (replace(BUND_2030, terms=replace(BUND_2030.terms, coupon_frequency=3)), "BOND_TERMS"),
    ],
    ids=[
        "action sur la place des matières premières",
        "secteur manquant",
        "symbole de paire inversé",
        "paire d'une seule devise",
        "obligation déjà échue",
        "coupon de 25 %",
        "coupon trois fois par an",
    ],
)
def test_an_inconsistent_instrument_is_refused(instrument: NewInstrument, code: str) -> None:
    problem = instrument_problem(instrument, TODAY)

    assert problem is not None
    assert problem.code == code


def test_a_bond_is_described_like_those_of_the_catalogue() -> None:
    assert attributes_of(BUND_2030) == {
        "issuer": "République fédérale d'Allemagne",
        "issuerCountry": "DE",
        "couponRate": "0.025",
        "maturityDate": "2030-08-15",
        "couponFrequency": 1,
        "faceValue": "100",
        "curveCurrency": "EUR",
        "creditSpreadBps": 0,
        "isRepresentativeIssue": False,
    }


@pytest.mark.parametrize("asset_class", list(AssetClass))
def test_each_class_starts_with_its_model_and_valid_parameters(asset_class: AssetClass) -> None:
    model, values = starting_model(asset_class, Decimal("80.5"))
    adjustable = INSTRUMENT_PARAMETERS[model]

    if model is SimulationModel.YIELD_CURVE:
        assert adjustable == ()
    else:
        assert (
            check_parameters(adjustable, {name: values[name.value] for name in adjustable}) is None
        )
    assert values["averageDailyVolume"] == 0.0


def test_a_commodity_starts_at_its_equilibrium_price() -> None:
    _, values = starting_model(AssetClass.COMMODITY, Decimal("80.5"))

    assert values["longTermPrice"] == 80.5
