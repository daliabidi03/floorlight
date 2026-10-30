"""Instruments ajoutés par l'administrateur (ADM-02, ADR-007 D20).

Chaque classe d'actifs a sa ou ses places, et la place donne la devise : une action de New York
est en USD, une obligation de la zone euro en EUR. Seules les caractéristiques financières de la
classe sont saisies (coupon et échéance d'une obligation, devises d'une paire…). Le modèle de prix
de départ dépend de la classe ; ses paramètres se règlent ensuite (ADM-06, D18).
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.domain.instrument import AssetClass
from app.domain.model_parameters import SimulationModel
from app.domain.sector_taxonomy import Sector

EQUITY_MARKETS = (
    "NYSE",
    "NASDAQ",
    "EURONEXT_PARIS",
    "EURONEXT_AMSTERDAM",
    "XETRA",
    "SIX",
    "TSE",
    "HKEX",
    "TWSE",
    "KRX",
    "NSE",
    "SAO_PAULO",
    "BVMT",
)
MARKETS_OF_CLASS: dict[AssetClass, tuple[str, ...]] = {
    AssetClass.EQUITY: EQUITY_MARKETS,
    AssetClass.BOND: ("BONDS_US", "BONDS_EUR", "BONDS_TND"),
    AssetClass.COMMODITY: ("CME_GLOBEX", "CBOT_GRAINS", "ICE_US_COFFEE", "ICE_US_SUGAR"),
    AssetClass.FOREX: ("FOREX",),
    # Un indice se suit aux heures de la place de ses actions
    AssetClass.INDEX: EQUITY_MARKETS,
}
MARKET_CURRENCY = {
    "NYSE": "USD",
    "NASDAQ": "USD",
    "EURONEXT_PARIS": "EUR",
    "EURONEXT_AMSTERDAM": "EUR",
    "XETRA": "EUR",
    "SIX": "CHF",
    "TSE": "JPY",
    "HKEX": "HKD",
    "TWSE": "TWD",
    "KRX": "KRW",
    "NSE": "INR",
    "SAO_PAULO": "BRL",
    "BVMT": "TND",
    "CME_GLOBEX": "USD",
    "CBOT_GRAINS": "USD",
    "ICE_US_COFFEE": "USD",
    "ICE_US_SUGAR": "USD",
    "BONDS_US": "USD",
    "BONDS_EUR": "EUR",
    "BONDS_TND": "TND",
}
# Devises des places du catalogue, et celles des grandes paires (AUD, CAD)
PAIR_CURRENCIES = (
    "USD",
    "EUR",
    "GBP",
    "JPY",
    "CHF",
    "AUD",
    "CAD",
    "HKD",
    "TWD",
    "KRW",
    "INR",
    "BRL",
    "TND",
)
COUPON_FREQUENCIES = (1, 2, 4)
MAX_COUPON_RATE = Decimal("0.2")
MAX_CREDIT_SPREAD_BPS = 2_000
MAX_MATURITY_YEARS = 50
FACE_VALUE = "100"

# Paramètres de départ : ordres de grandeur du catalogue (migration 0003), réglables ensuite
EQUITY_START = {
    "drift": 0.06,
    "volatility": 0.25,
    "jumpIntensity": 0.5,
    "jumpMean": -0.04,
    "jumpVolatility": 0.06,
}
COMMODITY_MEAN_REVERSION = 1.0
COMMODITY_VOLATILITY = 0.30
FOREX_START = {"drift": 0.0, "volatility": 0.08}
# Un indice diversifié bouge moins qu'une action seule, mais connaît aussi les krachs
INDEX_START = {
    "drift": 0.06,
    "volatility": 0.18,
    "jumpIntensity": 0.3,
    "jumpMean": -0.05,
    "jumpVolatility": 0.05,
}


@dataclass(frozen=True, slots=True)
class InstrumentTerms:
    """Caractéristiques propres à la classe d'actifs ; celles des autres classes restent vides."""

    # Un des 11 secteurs communs (ADR-016 D3), rangé dans la colonne `sector`
    sector: Sector | None = None
    unit: str | None = None
    base_currency: str | None = None
    quote_currency: str | None = None
    issuer: str | None = None
    issuer_country: str | None = None
    coupon_rate: Decimal | None = None
    maturity_date: date | None = None
    coupon_frequency: int | None = None
    credit_spread_bps: int | None = None


@dataclass(frozen=True, slots=True)
class NewInstrument:
    symbol: str
    name: str
    asset_class: AssetClass
    market_code: str
    tick_size: Decimal
    lot_size: Decimal
    description: str
    history_symbol: str | None
    terms: InstrumentTerms


@dataclass(frozen=True, slots=True)
class InstrumentProblem:
    code: str
    detail: str


def currency_of(instrument: NewInstrument) -> str:
    """Devise de cotation : celle de la place, ou la seconde devise d'une paire."""
    if instrument.asset_class is AssetClass.FOREX:
        return instrument.terms.quote_currency or ""
    return MARKET_CURRENCY.get(instrument.market_code, "")


def instrument_problem(instrument: NewInstrument, today: date) -> InstrumentProblem | None:
    """Pourquoi l'instrument ne peut pas être ajouté, ou None."""
    markets = MARKETS_OF_CLASS[instrument.asset_class]
    if instrument.market_code not in markets:
        return InstrumentProblem(
            "MARKET_NOT_FOR_CLASS",
            f"Cette classe d'actifs se cote sur : {', '.join(markets)}.",
        )
    terms = instrument.terms
    match instrument.asset_class:
        case AssetClass.EQUITY:
            return _required(terms.sector, "Indiquez le secteur de l'entreprise.")
        case AssetClass.COMMODITY:
            return _required(terms.unit, "Indiquez l'unité de cotation, ex. baril, once.")
        case AssetClass.FOREX:
            return _pair_problem(instrument)
        case AssetClass.BOND:
            return _bond_problem(terms, today)
        case AssetClass.INDEX:
            # Aucune caractéristique propre : nom, description et place suffisent
            return None


def attributes_of(instrument: NewInstrument) -> dict[str, object]:
    """Caractéristiques enregistrées (colonne `attributes`), comme celles du catalogue."""
    terms = instrument.terms
    match instrument.asset_class:
        case AssetClass.EQUITY:
            # Le secteur a sa colonne (filtre de l'écran Marchés), pas d'attribut
            return {}
        case AssetClass.COMMODITY:
            return {"unit": terms.unit}
        case AssetClass.FOREX:
            return {"baseCurrency": terms.base_currency, "quoteCurrency": terms.quote_currency}
        case AssetClass.BOND:
            attributes: dict[str, object] = {
                "issuer": terms.issuer,
                "couponRate": str(terms.coupon_rate),
                "maturityDate": terms.maturity_date.isoformat() if terms.maturity_date else None,
                "couponFrequency": terms.coupon_frequency,
                "faceValue": FACE_VALUE,
                "curveCurrency": currency_of(instrument),
                "creditSpreadBps": terms.credit_spread_bps or 0,
                # Émission saisie par l'administrateur, pas une émission type du catalogue
                "isRepresentativeIssue": False,
            }
            if terms.issuer_country:
                attributes["issuerCountry"] = terms.issuer_country
            return attributes
        case AssetClass.INDEX:
            return {}


def starting_model(
    asset_class: AssetClass, reference_price: Decimal
) -> tuple[SimulationModel, dict[str, float]]:
    """Modèle de prix de départ et ses paramètres ; volume quotidien moyen inconnu (0)."""
    no_volume = {"averageDailyVolume": 0.0}
    match asset_class:
        case AssetClass.EQUITY:
            return SimulationModel.MERTON, {**EQUITY_START, **no_volume}
        case AssetClass.COMMODITY:
            return SimulationModel.MEAN_REVERTING, {
                "meanReversion": COMMODITY_MEAN_REVERSION,
                "longTermPrice": float(reference_price),
                "volatility": COMMODITY_VOLATILITY,
                **no_volume,
            }
        case AssetClass.FOREX:
            return SimulationModel.GBM, {**FOREX_START, **no_volume}
        case AssetClass.BOND:
            return SimulationModel.YIELD_CURVE, no_volume
        case AssetClass.INDEX:
            return SimulationModel.MERTON, {**INDEX_START, **no_volume}


def _required(value: str | None, message: str) -> InstrumentProblem | None:
    return InstrumentProblem("TERMS_INCOMPLETE", message) if not value else None


def _pair_problem(instrument: NewInstrument) -> InstrumentProblem | None:
    base, quote = instrument.terms.base_currency, instrument.terms.quote_currency
    if base not in PAIR_CURRENCIES or quote not in PAIR_CURRENCIES or base == quote:
        return InstrumentProblem(
            "PAIR_CURRENCIES",
            f"Choisissez deux devises différentes parmi {', '.join(PAIR_CURRENCIES)}.",
        )
    if instrument.symbol != f"{base}{quote}":
        return InstrumentProblem(
            "PAIR_SYMBOL",
            f"Le symbole d'une paire est la devise de base suivie de l'autre : {base}{quote}.",
        )
    return None


def _bond_problem(terms: InstrumentTerms, today: date) -> InstrumentProblem | None:
    if not terms.issuer:
        return InstrumentProblem("TERMS_INCOMPLETE", "Indiquez l'émetteur de l'obligation.")
    if terms.coupon_rate is None or not Decimal(0) <= terms.coupon_rate <= MAX_COUPON_RATE:
        return InstrumentProblem(
            "BOND_TERMS", "Le coupon annuel est compris entre 0 % et 20 % (0.0375 pour 3,75 %)."
        )
    latest = today.replace(year=today.year + MAX_MATURITY_YEARS)
    if terms.maturity_date is None or not today < terms.maturity_date <= latest:
        return InstrumentProblem(
            "BOND_TERMS", f"L'échéance tombe dans les {MAX_MATURITY_YEARS} prochaines années."
        )
    if terms.coupon_frequency not in COUPON_FREQUENCIES:
        return InstrumentProblem("BOND_TERMS", "Le coupon se paie 1, 2 ou 4 fois par an.")
    spread = terms.credit_spread_bps or 0
    if not 0 <= spread <= MAX_CREDIT_SPREAD_BPS:
        return InstrumentProblem(
            "BOND_TERMS", f"L'écart de crédit va de 0 à {MAX_CREDIT_SPREAD_BPS} points de base."
        )
    return None
