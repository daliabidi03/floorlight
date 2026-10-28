"""Schéma de `GET /instruments/{symbol}/fundamentals` : fiche fondamentale (ANA-02).

Montants et ratios en `Decimal` : texte exact dans le JSON (« 47941000000 », « 23.0263 »).
"""

from datetime import date, datetime
from decimal import Decimal

from pydantic import Field

from app.domain.fundamentals import DividendBasis, FundamentalMetric
from app.domain.instrument import AssetClass
from app.domain.macro import Zone
from app.domain.quote import DataSource as QuoteSource
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.schemas.macro import MacroIndicatorResponse, to_macro_indicator
from app.services.fundamentals_service import (
    CurrencySheet,
    EquitySheet,
    FigureLine,
    FundamentalsSheet,
    RatiosStatus,
    ZoneSheet,
)


class CompanyFigureResponse(CamelModel):
    metric: FundamentalMetric
    value: Decimal = Field(
        description="Montant publié (unités, pas millions)", examples=["47941000000"]
    )
    currency: str = Field(examples=["USD"])
    period_end: date = Field(description="Clôture de l'exercice")
    previous_value: Decimal | None = Field(description="Même chiffre, exercice précédent")
    growth: Decimal | None = Field(
        description="Croissance sur un an, décimale (0.0187 = +1,87 %) ; flux seulement"
    )
    dividend_basis: DividendBasis | None = Field(
        description="Dividende par action : proposé au titre de l'exercice, versé ou déclaré"
    )
    concepts: str = Field(description="Concepts XBRL lus, additionnés s'il y en a plusieurs")
    source: str = Field(description="Code de la source (voir `sources`)", examples=["SEC_EDGAR"])
    filing_url: str = Field(description="Rapport annuel d'origine")


class PriceUsedResponse(CamelModel):
    value: Decimal = Field(examples=["70.00"])
    currency: str = Field(examples=["USD"])
    source: QuoteSource = Field(description="Mode des données du cours")
    at: datetime = Field(description="Heure de la cotation (UTC)")


class ConversionResponse(CamelModel):
    pair_symbol: str = Field(examples=["EURUSD"])
    base_currency: str = Field(examples=["EUR"])
    quote_currency: str = Field(examples=["USD"])
    rate: Decimal = Field(description="Unités de la devise de cotation pour 1 unité de base")
    at: datetime


class EquityRatiosResponse(CamelModel):
    price_earnings: Decimal | None = Field(description="PER : cours / BPA dilué (F-ANA-06)")
    dividend_yield: Decimal | None = Field(
        description="Rendement du dividende, décimal : dividende par action / cours (F-ANA-07)"
    )
    net_debt: Decimal | None = Field(
        description="Dette financière - trésorerie, devise des comptes (F-ANA-08)"
    )
    gearing: Decimal | None = Field(description="Dette nette / capitaux propres (F-ANA-08)")
    bank_leverage: Decimal | None = Field(
        description="Banque : total de l'actif / capitaux propres (F-ANA-09)"
    )


class EquityFundamentalsResponse(CamelModel):
    fiscal_year: int = Field(examples=[2025])
    figures: list[CompanyFigureResponse] = Field(description="Chiffres du dernier exercice publié")
    price: PriceUsedResponse | None = Field(description="Cours utilisé pour les ratios")
    conversion: ConversionResponse | None = Field(
        description="Paire utilisée quand les comptes ne sont pas dans la devise du cours"
    )
    ratios: EquityRatiosResponse
    ratios_status: RatiosStatus = Field(
        description="COMPUTED, ou pourquoi les ratios au cours manquent : NO_PRICE, "
        "NO_CONVERSION, REPLAY (cours d'une autre époque que les comptes)"
    )


class ZoneFundamentalsResponse(CamelModel):
    zone: Zone
    currency: str = Field(examples=["EUR"])
    policy_rate: MacroIndicatorResponse | None
    inflation: MacroIndicatorResponse | None


class CurrencyFundamentalsResponse(CamelModel):
    base: ZoneFundamentalsResponse = Field(description="Zone de la devise de base")
    quote: ZoneFundamentalsResponse = Field(description="Zone de la devise de cotation")
    policy_rate_differential: float | None = Field(
        description="Taux directeur de la base - celui de la cotation, décimal (0.006 = 0,60 pt)"
    )
    inflation_differential: float | None = Field(
        description="Inflation de la base - celle de la cotation, décimale"
    )


class FundamentalsResponse(CamelModel):
    symbol: str = Field(examples=["KO"])
    asset_class: AssetClass
    equity: EquityFundamentalsResponse | None = Field(
        description="Action : comptes annuels et ratios ; absent sans comptes enregistrés"
    )
    currency_pair: CurrencyFundamentalsResponse | None = Field(
        description="Paire de devises : macroéconomie des deux zones"
    )
    sources: list[DataSourceResponse] = Field(
        description="Sources citées, avec leur licence et leur date de récupération"
    )


def to_fundamentals_response(sheet: FundamentalsSheet) -> FundamentalsResponse:
    return FundamentalsResponse(
        symbol=sheet.instrument.symbol,
        asset_class=sheet.instrument.asset_class,
        equity=None if sheet.equity is None else _to_equity(sheet.equity),
        currency_pair=None if sheet.currency is None else _to_currency(sheet.currency),
        sources=[to_source_response(source) for source in sheet.sources],
    )


def _to_equity(sheet: EquitySheet) -> EquityFundamentalsResponse:
    ratios = sheet.ratios
    return EquityFundamentalsResponse(
        fiscal_year=sheet.fiscal_year,
        figures=[_to_figure(line) for line in sheet.lines],
        price=(
            None
            if sheet.price is None
            else PriceUsedResponse(
                value=sheet.price.value,
                currency=sheet.price.currency,
                source=sheet.price.source,
                at=sheet.price.at,
            )
        ),
        conversion=(
            None
            if sheet.conversion is None
            else ConversionResponse(
                pair_symbol=sheet.conversion.pair_symbol,
                base_currency=sheet.conversion.rate.base,
                quote_currency=sheet.conversion.rate.quote,
                rate=sheet.conversion.rate.rate,
                at=sheet.conversion.at,
            )
        ),
        ratios=EquityRatiosResponse(
            price_earnings=ratios.price_earnings,
            dividend_yield=ratios.dividend_yield,
            net_debt=ratios.net_debt,
            gearing=ratios.gearing,
            bank_leverage=ratios.bank_leverage,
        ),
        ratios_status=sheet.ratios_status,
    )


def _to_figure(line: FigureLine) -> CompanyFigureResponse:
    figure = line.figure
    return CompanyFigureResponse(
        metric=figure.metric,
        value=figure.value,
        currency=figure.currency,
        period_end=figure.period_end,
        previous_value=None if line.previous is None else line.previous.value,
        growth=line.growth,
        dividend_basis=figure.dividend_basis,
        concepts=figure.concepts,
        source=figure.source,
        filing_url=figure.filing_url,
    )


def _to_currency(sheet: CurrencySheet) -> CurrencyFundamentalsResponse:
    return CurrencyFundamentalsResponse(
        base=_to_zone(sheet.base),
        quote=_to_zone(sheet.quote),
        policy_rate_differential=sheet.policy_rate_differential,
        inflation_differential=sheet.inflation_differential,
    )


def _to_zone(sheet: ZoneSheet) -> ZoneFundamentalsResponse:
    return ZoneFundamentalsResponse(
        zone=sheet.zone,
        currency=sheet.currency,
        policy_rate=None if sheet.policy_rate is None else to_macro_indicator(sheet.policy_rate),
        inflation=None if sheet.inflation is None else to_macro_indicator(sheet.inflation),
    )
