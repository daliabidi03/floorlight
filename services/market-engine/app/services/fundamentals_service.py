"""Fiche fondamentale d'un instrument (ANA-02, ADR-007 D15).

- Action : comptes du dernier exercice publié, croissance sur un an, et ratios au dernier cours
  (PER, rendement du dividende, endettement ; levier pour une banque), devise convertie au cours
  du moment quand les comptes ne sont pas publiés dans la devise de cotation.
- Paire de devises : taux directeur et inflation des deux zones, et leurs écarts (UI-06).
- Obligation : coupon, échéance, rendement actuariel au dernier prix (F-ANA-11) et notations
  de l'État émetteur.
- Matière première : facteurs d'offre et de demande, avec la publication à suivre.

Les ratios d'une action ne sont pas calculés pendant un rejeu : un cours de 2008 rapporté aux
comptes de 2025 mélangerait deux époques. Le rendement d'une obligation, lui, se calcule à la date
du marché (rejouée pendant un rejeu) : prix et échéance restante sont alors de la même époque.
"""

import json
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Protocol

from redis import Redis

from app.domain.bond_pricing import FixedRateBond, year_fraction, yield_to_maturity
from app.domain.catalogue_filter import QuoteFigures
from app.domain.fundamentals import (
    CommodityFactor,
    CompanyFigure,
    FundamentalMetric,
    FxRate,
    IssuerRating,
    bank_leverage,
    convert,
    dividend_yield,
    gearing,
    net_debt,
    price_earnings_ratio,
    simple_growth,
)
from app.domain.instrument import AssetClass, Instrument
from app.domain.macro import RATE_DECIMALS, MacroIndicatorKind, MacroReading, Zone, latest_readings
from app.domain.official_curve import CURVE_METHODS
from app.domain.quote import DataSource as QuoteSource
from app.domain.quote import Quote, quote_from_message
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.fundamentals_repository import FundamentalsRepository
from app.services.fundamentals_sources import ACCOUNTS_NOT_AVAILABLE
from app.services.macro_repository import MacroRepository
from app.services.macro_service import FIGURES_PER_INDICATOR
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.official_report_repository import OfficialReport, OfficialReportRepository
from app.services.quote_channels import latest_quote_key
from app.services.reference_repository import ReferenceRepository

Metric = FundamentalMetric
# Indicateurs dont la croissance sur un an se lit (les flux de l'exercice)
GROWTH_METRICS = (
    Metric.REVENUE,
    Metric.NET_INCOME,
    Metric.DILUTED_EPS,
    Metric.DIVIDEND_PER_SHARE,
)
ZONE_OF_CURRENCY = {"USD": Zone.US, "EUR": Zone.EUROZONE, "GBP": Zone.UNITED_KINGDOM}
ZONE_OF_CURRENCY |= {"JPY": Zone.JAPAN, "CHF": Zone.SWITZERLAND, "TND": Zone.TUNISIA}
# Rapports officiels cités sur la fiche d'une matière première (ADR-014 D5) : les stocks de brut
# des États-Unis pèsent sur le WTI et, par l'arbitrage entre les deux, sur le Brent
COMMODITY_REPORTS = {
    "CL": ("US_COMMERCIAL_CRUDE_STOCKS",),
    "BZ": ("US_COMMERCIAL_CRUDE_STOCKS",),
}
RATINGS_SOURCE = "CREDIT_RATINGS"
EDITORIAL_SOURCE = "FLOORLIGHT_EDITORIAL"
# Un rapport annuel est déposé au plus 4 mois après la clôture (20-F ; ESEF ; 10-K : 60 à 90
# jours) : au-delà d'un an et 4 mois, l'exercice suivant est normalement déjà publié (ADR-014).
FISCAL_YEAR_DAYS = 366
ANNUAL_REPORT_DEADLINE_DAYS = 122


def _why_no_accounts(instrument: Instrument) -> str | None:
    if instrument.is_etf:
        return "Un ETF est un fonds : il suit un indice et ne publie pas de comptes de société."
    return ACCOUNTS_NOT_AVAILABLE.get(instrument.symbol)


class RatiosStatus(StrEnum):
    COMPUTED = "COMPUTED"
    NO_PRICE = "NO_PRICE"  # aucun cours publié pour l'instant
    NO_CONVERSION = "NO_CONVERSION"  # aucun cours de la paire de devises nécessaire
    REPLAY = "REPLAY"  # cours rejoué : d'une autre époque que les comptes


class LatestQuotes(Protocol):
    def latest(self, symbol: str) -> Quote | None: ...


class RedisLatestQuotes:
    """Dernière cotation publiée par le fil des prix (clé `quote:latest:<SYMBOLE>`)."""

    def __init__(self, redis: Redis) -> None:
        self.redis = redis

    def latest(self, symbol: str) -> Quote | None:
        message = self.redis.get(latest_quote_key(symbol))
        if message is None:
            return None
        return quote_from_message(json.loads(message))

    def day_changes(self, symbols: Sequence[str]) -> dict[str, Decimal]:
        """Variation depuis la clôture de la veille de plusieurs instruments, en une lecture (MGET),
        sur leur dernière cotation : seuls le prix et la clôture de la veille sont relus."""
        if not symbols:
            return {}
        messages = self.redis.mget([latest_quote_key(symbol) for symbol in symbols])
        changes: dict[str, Decimal] = {}
        for symbol, message in zip(symbols, messages, strict=True):
            if message is not None:
                quote = json.loads(message)
                changes[symbol] = Decimal(quote["price"]) - Decimal(quote["previousClose"])
        return changes

    def quote_sources(self, symbols: Sequence[str]) -> dict[str, QuoteSource]:
        """Source de la dernière cotation de plusieurs instruments, en une lecture (EXT-60)."""
        if not symbols:
            return {}
        messages = self.redis.mget([latest_quote_key(symbol) for symbol in symbols])
        return {
            symbol: QuoteSource(json.loads(message)["source"])
            for symbol, message in zip(symbols, messages, strict=True)
            if message is not None
        }

    def quote_figures(self, symbols: Sequence[str]) -> dict[str, QuoteFigures]:
        """Dernier cours et clôture de la veille de plusieurs instruments, pour le tri (EXT-22)."""
        if not symbols:
            return {}
        messages = self.redis.mget([latest_quote_key(symbol) for symbol in symbols])
        figures: dict[str, QuoteFigures] = {}
        for symbol, message in zip(symbols, messages, strict=True):
            if message is not None:
                quote = json.loads(message)
                figures[symbol] = QuoteFigures(
                    Decimal(quote["price"]), Decimal(quote["previousClose"])
                )
        return figures


@dataclass(frozen=True, slots=True)
class FigureLine:
    """Un chiffre de l'exercice, avec celui de l'exercice précédent et la croissance."""

    figure: CompanyFigure
    previous: CompanyFigure | None
    growth: Decimal | None


@dataclass(frozen=True, slots=True)
class PriceUsed:
    value: Decimal
    currency: str
    source: QuoteSource
    at: datetime


@dataclass(frozen=True, slots=True)
class Conversion:
    pair_symbol: str
    rate: FxRate
    at: datetime


@dataclass(frozen=True, slots=True)
class EquityRatios:
    price_earnings: Decimal | None = None
    dividend_yield: Decimal | None = None
    net_debt: Decimal | None = None
    gearing: Decimal | None = None
    bank_leverage: Decimal | None = None


@dataclass(frozen=True, slots=True)
class EquitySheet:
    fiscal_year: int
    lines: list[FigureLine]
    # Exercice clos depuis plus d'un an et 4 mois : un rapport plus récent est déjà dû, mais la
    # source ne publie pas encore ses chiffres structurés
    is_newer_report_expected: bool
    price: PriceUsed | None
    conversion: Conversion | None
    ratios: EquityRatios
    ratios_status: RatiosStatus


@dataclass(frozen=True, slots=True)
class ZoneSheet:
    """Taux directeur et inflation de la zone d'une devise ; `zone` vide quand Floorlight ne
    suit pas ses indicateurs (ex. le dinar tunisien)."""

    zone: Zone | None
    currency: str
    policy_rate: MacroReading | None
    inflation: MacroReading | None


@dataclass(frozen=True, slots=True)
class CurrencySheet:
    base: ZoneSheet
    quote: ZoneSheet
    policy_rate_differential: float | None
    inflation_differential: float | None


@dataclass(frozen=True, slots=True)
class OfficialCurveUsed:
    """La courbe de taux officielle sur laquelle le prix de l'obligation est calculé (étape 3)."""

    source: DataSource
    day: date
    retrieved_at: datetime
    credit_spread_bps: int
    # Vrai si l'obligation est calculée sur une courbe qui n'est pas celle de son émetteur (OAT et
    # BTP sur la courbe AAA de la BCE) : son écart de crédit vient alors de `credit_spread_source`
    is_spread_estimated: bool
    credit_spread_source: str | None
    method: str


@dataclass(frozen=True, slots=True)
class BondSheet:
    issuer_country: str | None
    settlement: date
    years_to_maturity: float
    price: PriceUsed | None
    yield_to_maturity: float | None
    ratings: list[IssuerRating]
    official_curve: OfficialCurveUsed | None = None


@dataclass(frozen=True, slots=True)
class FundamentalsSheet:
    """La section qui correspond à la classe d'actif ; les autres restent vides."""

    instrument: Instrument
    sources: list[DataSource]
    equity: EquitySheet | None = None
    currency: CurrencySheet | None = None
    bond: BondSheet | None = None
    commodity_factors: list[CommodityFactor] | None = None
    commodity_reports: list[OfficialReport] | None = None
    # Action sans comptes : pourquoi aucune source structurée, gratuite et vérifiée n'en publie
    accounts_unavailable_reason: str | None = None


class FundamentalsService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        fundamentals: FundamentalsRepository,
        macro: MacroRepository,
        sources: DataSourceRepository,
        quotes: LatestQuotes,
        references: ReferenceRepository,
        market_time: Callable[[], datetime],
        official_curves: OfficialCurveRepository,
        reports: OfficialReportRepository,
    ) -> None:
        self.official_curves = official_curves
        self.reports = reports
        self.catalogue = catalogue
        self.fundamentals = fundamentals
        self.macro = macro
        self.sources = sources
        self.quotes = quotes
        self.references = references
        self.market_time = market_time

    def sheet(self, symbol: str) -> FundamentalsSheet:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        if instrument.asset_class is AssetClass.EQUITY:
            equity = self._equity(instrument)
            cited = set() if equity is None else {line.figure.source for line in equity.lines}
            if equity is not None and equity.price is not None:
                cited.add(equity.price.source.value)
            return FundamentalsSheet(
                instrument,
                self.sources.find_all(cited),
                equity=equity,
                accounts_unavailable_reason=(
                    _why_no_accounts(instrument) if equity is None else None
                ),
            )
        if instrument.asset_class is AssetClass.FOREX:
            currency = self._currency(instrument)
            cited = {
                reading.latest.source
                for zone in (currency.base, currency.quote)
                for reading in (zone.policy_rate, zone.inflation)
                if reading is not None
            }
            return FundamentalsSheet(instrument, self.sources.find_all(cited), currency=currency)
        if instrument.asset_class is AssetClass.INDEX:
            # Un indice n'a ni comptes, ni coupon : sa fiche explique ce qu'il mesure
            return FundamentalsSheet(instrument, [])
        if instrument.asset_class is AssetClass.BOND:
            bond = self._bond(instrument)
            cited = {RATINGS_SOURCE} if bond.ratings else set()
            if bond.price is not None:
                cited.add(bond.price.source.value)
            if bond.official_curve is not None:
                cited.add(bond.official_curve.source.code)
            return FundamentalsSheet(instrument, self.sources.find_all(cited), bond=bond)
        factors = self.references.factors_of(instrument.symbol)
        reports = [
            report
            for code in COMMODITY_REPORTS.get(instrument.symbol, ())
            if (report := self.reports.latest(code)) is not None
        ]
        cited = ({EDITORIAL_SOURCE} if factors else set()) | {report.source for report in reports}
        return FundamentalsSheet(
            instrument,
            self.sources.find_all(cited),
            commodity_factors=factors,
            commodity_reports=reports,
        )

    def _bond(self, instrument: Instrument) -> BondSheet:
        """Rendement actuariel au dernier prix, à la date du marché (rejouée pendant un rejeu)."""
        terms = FixedRateBond.from_attributes(instrument.attributes)
        settlement = self.market_time().date()
        country = instrument.attributes.get("issuerCountry")
        ratings = [] if country is None else self.references.ratings_of(str(country))
        quote = self.quotes.latest(instrument.symbol)
        price = (
            None
            if quote is None
            else PriceUsed(quote.price, instrument.currency, quote.source, quote.market_time)
        )
        return BondSheet(
            issuer_country=None if country is None else str(country),
            settlement=settlement,
            years_to_maturity=round(max(year_fraction(settlement, terms.maturity), 0.0), 4),
            price=price,
            yield_to_maturity=None if price is None else _yield(terms, settlement, price.value),
            ratings=ratings,
            official_curve=self._official_curve(instrument),
        )

    def _official_curve(self, instrument: Instrument) -> OfficialCurveUsed | None:
        """La dernière courbe officielle de l'obligation, avec sa source ; aucune si l'obligation
        n'en a pas (BTA tunisien) ou si aucune courbe n'est encore enregistrée."""
        code = instrument.attributes.get("officialCurve")
        if code is None:
            return None
        latest = self.official_curves.latest(str(code), 1)
        sources = self.sources.find_all({str(code)})
        if not latest or not sources:
            return None
        spread = int(str(instrument.attributes.get("creditSpreadBps", 0)))
        return OfficialCurveUsed(
            source=sources[0],
            day=latest[0].day,
            retrieved_at=latest[0].retrieved_at,
            credit_spread_bps=spread,
            is_spread_estimated=spread != 0,
            credit_spread_source=_spread_source(instrument),
            method=CURVE_METHODS[str(code)],
        )

    def _equity(self, instrument: Instrument) -> EquitySheet | None:
        figures = self.fundamentals.figures_of(instrument.symbol)
        if not figures:
            return None
        fiscal_year = max(figure.fiscal_year for figure in figures)
        latest = {f.metric: f for f in figures if f.fiscal_year == fiscal_year}
        previous = {f.metric: f for f in figures if f.fiscal_year == fiscal_year - 1}
        lines = [
            FigureLine(
                figure,
                previous.get(metric),
                _growth(figure, previous.get(metric)) if metric in GROWTH_METRICS else None,
            )
            for metric, figure in sorted(
                latest.items(), key=lambda item: list(Metric).index(item[0])
            )
        ]
        balance_ratios = _balance_ratios(latest)
        period_end = max(figure.period_end for figure in latest.values())
        is_newer_expected = (self.market_time().date() - period_end).days > (
            FISCAL_YEAR_DAYS + ANNUAL_REPORT_DEADLINE_DAYS
        )
        quote = self.quotes.latest(instrument.symbol)
        if quote is None:
            return EquitySheet(
                fiscal_year,
                lines,
                is_newer_expected,
                None,
                None,
                balance_ratios,
                RatiosStatus.NO_PRICE,
            )
        price = PriceUsed(quote.price, instrument.currency, quote.source, quote.market_time)
        if quote.source is QuoteSource.HISTORICAL_REPLAY:
            return EquitySheet(
                fiscal_year,
                lines,
                is_newer_expected,
                price,
                None,
                balance_ratios,
                RatiosStatus.REPLAY,
            )
        conversion = None
        reported = _foreign_currency(latest, instrument.currency)
        if reported is not None:
            conversion = self._conversion(reported, instrument.currency)
            if conversion is None:
                return EquitySheet(
                    fiscal_year,
                    lines,
                    is_newer_expected,
                    price,
                    None,
                    balance_ratios,
                    RatiosStatus.NO_CONVERSION,
                )
        ratios = _market_ratios(latest, price, conversion, balance_ratios)
        return EquitySheet(
            fiscal_year,
            lines,
            is_newer_expected,
            price,
            conversion,
            ratios,
            RatiosStatus.COMPUTED,
        )

    def _conversion(self, reported: str, price_currency: str) -> Conversion | None:
        """Cours du moment de la paire qui relie les deux devises ; None sans cours publié."""
        for pair in self.catalogue.list_instruments(AssetClass.FOREX):
            base = str(pair.attributes["baseCurrency"])
            quote_currency = str(pair.attributes["quoteCurrency"])
            if {base, quote_currency} != {reported, price_currency}:
                continue
            quote = self.quotes.latest(pair.symbol)
            if quote is None:
                return None
            rate = FxRate(base, quote_currency, quote.price)
            return Conversion(pair.symbol, rate, quote.market_time)
        return None

    def _currency(self, instrument: Instrument) -> CurrencySheet:
        readings = latest_readings(self.macro.latest(FIGURES_PER_INDICATOR))
        by_key = {(r.latest.zone, r.latest.kind): r for r in readings}

        def zone_sheet(currency: str) -> ZoneSheet:
            zone = ZONE_OF_CURRENCY.get(currency)
            if zone is None:
                return ZoneSheet(None, currency, None, None)
            return ZoneSheet(
                zone,
                currency,
                by_key.get((zone, MacroIndicatorKind.POLICY_RATE)),
                by_key.get((zone, MacroIndicatorKind.INFLATION)),
            )

        base = zone_sheet(str(instrument.attributes["baseCurrency"]))
        quote = zone_sheet(str(instrument.attributes["quoteCurrency"]))
        return CurrencySheet(
            base,
            quote,
            _differential(base.policy_rate, quote.policy_rate),
            _differential(base.inflation, quote.inflation),
        )


def _spread_source(instrument: Instrument) -> str | None:
    source = instrument.attributes.get("creditSpreadSource")
    return None if source is None else str(source)


def _foreign_currency(
    latest: dict[FundamentalMetric, CompanyFigure], price_currency: str
) -> str | None:
    """Devise du BPA ou du dividende quand elle diffère de celle du cours (TotalEnergies publie
    en USD, cote en EUR) ; None si tout est déjà dans la devise du cours."""
    currencies = {
        latest[metric].currency
        for metric in (Metric.DILUTED_EPS, Metric.DIVIDEND_PER_SHARE)
        if metric in latest
    } - {price_currency}
    return next(iter(currencies), None)


def _yield(terms: FixedRateBond, settlement: date, price: Decimal) -> float | None:
    """Rendement actuariel ; None pour une obligation échue ou un prix hors des rendements
    possibles (le prix vient d'un modèle : on ne bloque pas la fiche pour autant)."""
    try:
        return yield_to_maturity(terms, settlement, float(price))
    except ValueError:
        return None


def _growth(figure: CompanyFigure, previous: CompanyFigure | None) -> Decimal | None:
    if previous is None or previous.currency != figure.currency:
        return None
    return simple_growth(figure.value, previous.value)


def _balance_ratios(latest: dict[FundamentalMetric, CompanyFigure]) -> EquityRatios:
    """Ratios du bilan, sans le cours : endettement, ou levier pour une banque."""
    equity = latest.get(Metric.EQUITY)
    if equity is None:
        return EquityRatios()
    if Metric.TOTAL_ASSETS in latest:
        return EquityRatios(
            bank_leverage=bank_leverage(latest[Metric.TOTAL_ASSETS].value, equity.value)
        )
    debt, cash = latest.get(Metric.FINANCIAL_DEBT), latest.get(Metric.CASH)
    if debt is None or cash is None:
        return EquityRatios()
    amount = net_debt(debt.value, cash.value)
    return EquityRatios(net_debt=amount, gearing=gearing(amount, equity.value))


def _market_ratios(
    latest: dict[FundamentalMetric, CompanyFigure],
    price: PriceUsed,
    conversion: Conversion | None,
    balance: EquityRatios,
) -> EquityRatios:
    def in_price_currency(figure: CompanyFigure) -> Decimal:
        if figure.currency == price.currency or conversion is None:
            return figure.value
        return convert(figure.value, figure.currency, price.currency, conversion.rate)

    eps = latest.get(Metric.DILUTED_EPS)
    dividend = latest.get(Metric.DIVIDEND_PER_SHARE)
    return EquityRatios(
        price_earnings=None
        if eps is None
        else price_earnings_ratio(price.value, in_price_currency(eps)),
        dividend_yield=None
        if dividend is None
        else dividend_yield(in_price_currency(dividend), price.value),
        net_debt=balance.net_debt,
        gearing=balance.gearing,
        bank_leverage=balance.bank_leverage,
    )


def _differential(base: MacroReading | None, quote: MacroReading | None) -> float | None:
    """Écart de taux entre les deux zones (base - cotation), décimal comme les taux."""
    if base is None or quote is None:
        return None
    return round(base.latest.value - quote.latest.value, RATE_DECIMALS)
