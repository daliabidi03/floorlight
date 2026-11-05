"""Contrat public des places de cotation (EXT-11) : où elles sont, et si elles sont ouvertes.

Aucun prix ici : la page d'accueil, ouverte à tous, montre seulement des faits publics (horaires,
jours fériés, coordonnées). Les variations du jour sont réservées aux utilisateurs connectés.
"""

from datetime import datetime

from pydantic import Field

from app.domain.instrument import AssetClass
from app.domain.trading_session import SessionState
from app.schemas.candles import DataSourceResponse
from app.schemas.catalogue import CamelModel
from app.schemas.public_market import OfficialOriginResponse, to_official_origin
from app.services.catalogue_service import MarketView
from app.services.public_provenance import OfficialOrigin


class PlaceInstruments(CamelModel):
    asset_class: AssetClass
    instruments: int


class PublicPlaceResponse(CamelModel):
    code: str = Field(examples=["NYSE"])
    name: str = Field(examples=["New York Stock Exchange"])
    city: str | None = Field(
        description="Ville de la place ; vide pour un marché de gré à gré sans lieu unique",
        examples=["New York"],
    )
    latitude: float | None = Field(description="Latitude de la ville, degrés décimaux")
    longitude: float | None = Field(description="Longitude de la ville, degrés décimaux")
    timezone: str = Field(
        description="Fuseau horaire IANA de la place", examples=["America/New_York"]
    )
    session_state: SessionState = Field(description="État du marché maintenant")
    next_change_at: datetime = Field(description="Prochain changement d'état (UTC)")
    next_session_state: SessionState = Field(description="État après ce changement")
    reference_symbol: str | None = Field(
        description="Instrument dont la variation du jour représente la place (la variation "
        "elle-même est réservée aux utilisateurs connectés) ; vide s'il est archivé",
        examples=["SPX"],
    )
    reference_name: str | None = Field(description="Nom de cet instrument", examples=["S&P 500"])
    instruments: list[PlaceInstruments] = Field(
        description="Instruments actifs cotés ici, par classe d'actifs : le plancher de lumière"
    )
    official_origin: OfficialOriginResponse | None = Field(
        description="Site officiel de la place ; aucun pour un marché de gré à gré"
    )


class PublicPlacesResponse(CamelModel):
    places: list[PublicPlaceResponse]
    location_source: DataSourceResponse = Field(description="Source des coordonnées des villes")


def to_public_place(
    view: MarketView,
    instrument_names: dict[str, str],
    instruments: list[PlaceInstruments],
    origin: OfficialOrigin | None,
) -> PublicPlaceResponse:
    """`instrument_names` : les instruments actifs ; un repère archivé n'est pas donné."""
    location = view.market.location
    reference = view.market.reference_symbol
    reference_name = None if reference is None else instrument_names.get(reference)
    return PublicPlaceResponse(
        reference_symbol=None if reference_name is None else reference,
        reference_name=reference_name,
        code=view.market.code,
        name=view.market.name,
        city=None if location is None else location.city,
        latitude=None if location is None else location.latitude,
        longitude=None if location is None else location.longitude,
        timezone=view.market.schedule.timezone.key,
        session_state=view.status.state,
        next_change_at=view.status.next_change_at,
        next_session_state=view.status.next_state,
        instruments=instruments,
        official_origin=None if origin is None else to_official_origin(origin),
    )
