"""Le contrat du registre des places (EXT-24), sans aucun prix : des faits publics."""

from datetime import date, datetime

from pydantic import Field

from app.domain.place_registry import ComponentsStatus
from app.domain.trading_session import SessionState
from app.schemas.candles import DataSourceResponse
from app.schemas.catalogue import CamelModel, MarketResponse, to_market_response
from app.services.place_registry_service import PlaceView


class RegisteredPlaceResponse(CamelModel):
    mic: str = Field(description="Code ISO 10383", examples=["XPAR"])
    name: str = Field(examples=["Euronext Paris"])
    iso_name: str = Field(description="Nom publié dans la liste ISO 10383")
    country_code: str = Field(description="Code ISO 3166", examples=["FR"])
    city: str
    timezone: str = Field(description="Fuseau horaire IANA", examples=["Europe/Paris"])
    website: str | None = Field(description="Site officiel, d'après la liste ISO 10383")
    is_wfe_member: bool = Field(description="Membre de la World Federation of Exchanges")
    market_code: str | None = Field(
        description="Place de cotation du catalogue ; vide si ses horaires ne sont pas connus"
    )
    session_state: SessionState | None = Field(description="État maintenant ; vide : inconnu")
    next_change_at: datetime | None
    index_name: str | None = Field(description="Indice principal ; vide s'il n'est pas retenu")
    index_symbol: str | None = Field(description="Instrument de cet indice ; vide : sans cotation")
    components: ComponentsStatus
    component_count: int = Field(description="Composants de l'indice au catalogue")


class PlaceRegistryResponse(CamelModel):
    places: list[RegisteredPlaceResponse]
    built_at: date = Field(description="Date de construction du registre")
    sources: list[DataSourceResponse]


class PlaceDetailResponse(CamelModel):
    place: RegisteredPlaceResponse
    market: MarketResponse | None = Field(description="Horaires et jours fermés, s'ils sont connus")


def to_registered_place(view: PlaceView) -> RegisteredPlaceResponse:
    record = view.record
    return RegisteredPlaceResponse(
        mic=record.mic,
        name=record.name,
        iso_name=record.iso_name,
        country_code=record.country_code,
        city=record.city,
        timezone=record.timezone,
        website=record.website,
        is_wfe_member=record.is_wfe_member,
        market_code=record.market_code,
        session_state=None if view.market is None else view.market.status.state,
        next_change_at=None if view.market is None else view.market.status.next_change_at,
        index_name=record.index_name,
        index_symbol=record.index_symbol,
        components=view.components,
        component_count=view.component_count,
    )


def to_place_detail(view: PlaceView) -> PlaceDetailResponse:
    return PlaceDetailResponse(
        place=to_registered_place(view),
        market=None if view.market is None else to_market_response(view.market),
    )


class AdminPlaceResponse(CamelModel):
    mic: str = Field(examples=["XPAR"])
    name: str
    country_code: str
    city: str
    market_code: str | None = Field(description="Place du catalogue ; vide : aucun instrument")
    index_symbol: str | None
    has_data: bool = Field(
        description="Paraît à l'écran public : des instruments s'y négocient, ou son indice est "
        "suivi (EXT-66)"
    )


def to_admin_place(view: PlaceView) -> AdminPlaceResponse:
    record = view.record
    return AdminPlaceResponse(
        mic=record.mic,
        name=record.name,
        country_code=record.country_code,
        city=record.city,
        market_code=record.market_code,
        index_symbol=record.index_symbol,
        has_data=view.has_data,
    )
