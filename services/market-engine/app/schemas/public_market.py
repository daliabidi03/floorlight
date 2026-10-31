"""Schémas des routes publiques de la page d'accueil : chiffres du catalogue et recherche
(ADR-022 D1, D5). Faits publics seulement : aucun cours."""

from datetime import datetime

from pydantic import Field

from app.domain.instrument import AssetClass
from app.domain.instrument_search import MatchedField, SearchHit
from app.schemas.candles import DataSourceResponse
from app.schemas.catalogue import CamelModel


class AssetClassCount(CamelModel):
    asset_class: AssetClass
    instruments: int


class PublicFiguresResponse(CamelModel):
    instruments: int = Field(description="Instruments actifs du catalogue, indices compris")
    tradable: int = Field(description="Instruments négociables (hors indices)")
    by_asset_class: list[AssetClassCount]
    places: int = Field(description="Places de cotation")
    official_sources: int = Field(description="Institutions publiques dont les données sont citées")


class SearchHitResponse(CamelModel):
    symbol: str = Field(examples=["NESN"])
    name: str
    asset_class: AssetClass
    market_code: str
    currency: str
    isin: str | None
    matched: MatchedField = Field(description="Ce que la saisie a trouvé : symbole, ISIN, nom…")


def to_search_hit_response(hit: SearchHit) -> SearchHitResponse:
    isin = hit.instrument.attributes.get("isin")
    return SearchHitResponse(
        symbol=hit.instrument.symbol,
        name=hit.instrument.name,
        asset_class=hit.instrument.asset_class,
        market_code=hit.instrument.market_code,
        currency=hit.instrument.currency,
        isin=None if isin is None else str(isin),
        matched=hit.matched,
    )


class CountryInflationResponse(CamelModel):
    country_code: str = Field(description="ISO 3166-1 alpha-3", examples=["TUN"])
    numeric_code: str | None = Field(description="ISO 3166-1 numérique, celui des contours")
    country_name: str = Field(description="Nom français de la norme ISO 3166, ex. « Tunisie »")
    year: int
    percent: float = Field(description="Hausse des prix à la consommation sur l'année, en %")


class WorldInflationResponse(CamelModel):
    countries: list[CountryInflationResponse]
    latest_year: int | None = Field(description="Année la plus récente publiée")
    retrieved_at: datetime | None
    source: DataSourceResponse | None
