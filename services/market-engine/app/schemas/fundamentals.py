"""Schéma de `GET /instruments/{symbol}/fundamentals` : fiche fondamentale (ANA-02).

Montants et ratios en `Decimal` : texte exact dans le JSON (« 47941000000 », « 23.0263 »).
"""

from datetime import date, datetime
from decimal import Decimal

from pydantic import Field

from app.domain.fundamentals import (
    CommodityFactor,
    DividendBasis,
    FactorSide,
    FundamentalMetric,
    IssuerRating,
    RatingAgency,
    RatingOutlook,
)
from app.domain.instrument import AssetClass
from app.domain.macro import Zone
from app.domain.quote import DataSource as QuoteSource
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.schemas.macro import MacroIndicatorResponse, to_macro_indicator
from app.services.fundamentals_service import (
    BondSheet,
    CurrencySheet,
    EquitySheet,
    FigureLine,
    FundamentalsSheet,
    OfficialCurveUsed,
    PriceUsed,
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
    at: datetime = Field(
        description="Instant du cours sur sa place (UTC) : rejoué en Rejeu, différé en Réel différé"
    )


class ConversionResponse(CamelModel):
    pair_symbol: str = Field(examples=["EURUSD"])
    base_currency: str = Field(examples=["EUR"])
    quote_currency: str = Field(examples=["USD"])
    rate: Decimal = Field(description="Unités de la devise de cotation pour 1 unité de base")
    at: datetime = Field(description="Instant du cours de la paire sur sa place (UTC)")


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
    is_newer_report_expected: bool = Field(
        description="Exercice clos depuis plus d'un an et 4 mois : un rapport plus récent est "
        "déjà dû, mais la source n'en publie pas encore les chiffres structurés"
    )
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
    zone: Zone | None = Field(description="Zone suivie ; vide si ses indicateurs ne le sont pas")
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


class IssuerRatingResponse(CamelModel):
    agency: RatingAgency
    rating: str = Field(description="Note à long terme de l'agence", examples=["AA+"])
    outlook: RatingOutlook
    decided_on: date = Field(description="Dernière décision ou revue publiée")
    source_name: str = Field(examples=["Agence France Trésor"])
    source_url: str


class OfficialCurveUsedResponse(CamelModel):
    code: str = Field(examples=["BUNDESBANK_YIELD_CURVE"])
    name: str = Field(description="Source officielle de la courbe")
    url: str | None
    licence: str
    day: date = Field(description="Journée de la courbe : le prix calculé vaut pour ce jour-là")
    retrieved_at: datetime = Field(
        description="Heure à laquelle Floorlight a relevé la courbe (UTC)"
    )
    credit_spread_bps: int = Field(description="Écart de crédit ajouté aux taux de la courbe")
    is_spread_estimated: bool = Field(
        description="Vrai : la courbe n'est pas celle de l'émetteur, l'écart est une estimation"
        " fixe"
    )
    credit_spread_source: str | None = Field(
        description="D'où vient l'écart de crédit ; aucune source sans écart"
    )
    method: str = Field(description="Comment la courbe officielle devient un prix")


class BondFundamentalsResponse(CamelModel):
    issuer_country: str | None = Field(description="État émetteur (ISO 3166)", examples=["FR"])
    settlement: date = Field(
        description="Date du calcul : celle du marché, rejouée pendant un rejeu"
    )
    years_to_maturity: float = Field(description="Durée restante, en années (ACT/365)")
    price: PriceUsedResponse | None = Field(description="Prix coté utilisé, pour un nominal de 100")
    yield_to_maturity: float | None = Field(
        description="Rendement actuariel annuel, décimal (0.0502 = 5,02 %) (F-ANA-11)"
    )
    ratings: list[IssuerRatingResponse] = Field(description="Notes de l'État : S&P, Moody's, Fitch")
    official_curve: OfficialCurveUsedResponse | None = Field(
        description="Courbe officielle du prix calculé ; aucune pour une obligation simulée"
    )


class CommodityFactorResponse(CamelModel):
    side: FactorSide = Field(description="Offre, demande, stocks ou facteur financier")
    title: str
    explanation: str
    price_effect: str = Field(description="Ce que le facteur fait au prix, en une phrase")
    reference_name: str = Field(description="Publication à suivre")
    reference_url: str


class OfficialReportResponse(CamelModel):
    report: str = Field(
        description="Rapport officiel : US_COMMERCIAL_CRUDE_STOCKS (stocks commerciaux de brut des "
        "États-Unis, hors réserve stratégique, EIA)",
        examples=["US_COMMERCIAL_CRUDE_STOCKS"],
    )
    period_end: date = Field(description="Fin de la période publiée (semaine)")
    value: Decimal = Field(examples=["410.625"])
    unit: str = Field(description="MILLION_BARRELS : millions de barils")
    previous_period_end: date | None
    previous_value: Decimal | None
    source: str = Field(examples=["EIA_WPSR"])
    retrieved_at: datetime = Field(description="Heure du relevé par Floorlight")


class CommodityFundamentalsResponse(CamelModel):
    factors: list[CommodityFactorResponse]
    reports: list[OfficialReportResponse] = Field(
        description="Derniers chiffres des rapports officiels qui font bouger son prix"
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
    bond: BondFundamentalsResponse | None = Field(
        description="Obligation : rendement actuariel et notations de l'émetteur"
    )
    commodity: CommodityFundamentalsResponse | None = Field(
        description="Matière première : facteurs d'offre et de demande"
    )
    sources: list[DataSourceResponse] = Field(
        description="Sources citées, avec leur licence et leur date de récupération"
    )
    accounts_unavailable_reason: str | None = Field(
        description="Action sans comptes : pourquoi aucune source structurée, gratuite et "
        "vérifiée ne les publie ; vide sinon"
    )


def to_fundamentals_response(sheet: FundamentalsSheet) -> FundamentalsResponse:
    return FundamentalsResponse(
        symbol=sheet.instrument.symbol,
        asset_class=sheet.instrument.asset_class,
        equity=None if sheet.equity is None else _to_equity(sheet.equity),
        currency_pair=None if sheet.currency is None else _to_currency(sheet.currency),
        bond=None if sheet.bond is None else _to_bond(sheet.bond),
        commodity=(
            None
            if not sheet.commodity_factors and not sheet.commodity_reports
            else CommodityFundamentalsResponse(
                factors=[_to_factor(factor) for factor in sheet.commodity_factors or []],
                reports=[
                    OfficialReportResponse(
                        report=report.report,
                        period_end=report.period_end,
                        value=report.value,
                        unit=report.unit,
                        previous_period_end=report.previous_period_end,
                        previous_value=report.previous_value,
                        source=report.source,
                        retrieved_at=report.retrieved_at,
                    )
                    for report in sheet.commodity_reports or []
                ],
            )
        ),
        sources=[to_source_response(source) for source in sheet.sources],
        accounts_unavailable_reason=sheet.accounts_unavailable_reason,
    )


def _to_price(sheet_price: PriceUsed | None) -> PriceUsedResponse | None:
    if sheet_price is None:
        return None
    return PriceUsedResponse(
        value=sheet_price.value,
        currency=sheet_price.currency,
        source=sheet_price.source,
        at=sheet_price.at,
    )


def _to_bond(sheet: BondSheet) -> BondFundamentalsResponse:
    return BondFundamentalsResponse(
        issuer_country=sheet.issuer_country,
        settlement=sheet.settlement,
        years_to_maturity=sheet.years_to_maturity,
        price=_to_price(sheet.price),
        yield_to_maturity=sheet.yield_to_maturity,
        ratings=[_to_rating(rating) for rating in sheet.ratings],
        official_curve=_to_official_curve(sheet.official_curve),
    )


def _to_official_curve(curve: OfficialCurveUsed | None) -> OfficialCurveUsedResponse | None:
    if curve is None:
        return None
    return OfficialCurveUsedResponse(
        code=curve.source.code,
        name=curve.source.name,
        url=curve.source.url,
        licence=curve.source.licence,
        day=curve.day,
        retrieved_at=curve.retrieved_at,
        credit_spread_bps=curve.credit_spread_bps,
        is_spread_estimated=curve.is_spread_estimated,
        credit_spread_source=curve.credit_spread_source,
        method=curve.method,
    )


def _to_rating(rating: IssuerRating) -> IssuerRatingResponse:
    return IssuerRatingResponse(
        agency=rating.agency,
        rating=rating.rating,
        outlook=rating.outlook,
        decided_on=rating.decided_on,
        source_name=rating.source_name,
        source_url=rating.source_url,
    )


def _to_factor(factor: CommodityFactor) -> CommodityFactorResponse:
    return CommodityFactorResponse(
        side=factor.side,
        title=factor.title,
        explanation=factor.explanation,
        price_effect=factor.price_effect,
        reference_name=factor.reference_name,
        reference_url=factor.reference_url,
    )


def _to_equity(sheet: EquitySheet) -> EquityFundamentalsResponse:
    ratios = sheet.ratios
    return EquityFundamentalsResponse(
        fiscal_year=sheet.fiscal_year,
        figures=[_to_figure(line) for line in sheet.lines],
        is_newer_report_expected=sheet.is_newer_report_expected,
        price=_to_price(sheet.price),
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
