"""Lire le registre des places (EXT-24) : chaque place, et son état si ses horaires sont connus."""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Engine, text

from app.domain.place_registry import (
    ComponentsStatus,
    PlaceRecord,
    component_list_of,
    components_status,
)
from app.services.catalogue_service import CatalogueService, MarketView
from app.services.errors import NotFoundError


@dataclass(frozen=True, slots=True)
class PlaceView:
    record: PlaceRecord
    market: MarketView | None
    components: ComponentsStatus
    component_count: int


class PlaceRegistryService:
    def __init__(self, engine: Engine, catalogue: CatalogueService) -> None:
        self.engine = engine
        self.catalogue = catalogue

    def places(self, now: datetime) -> list[PlaceView]:
        with self.engine.connect() as connection:
            rows = connection.execute(
                text(
                    """
                    SELECT mic, name, iso_name, country_code, city, timezone, website,
                        is_wfe_member, market_code, index_name, index_symbol, built_at
                    FROM place_registry ORDER BY display_order
                    """
                )
            ).all()
            counts: dict[str, int] = {
                row.code: row.members
                for row in connection.execute(
                    text(
                        """
                        SELECT list.code, count(member.symbol) AS members
                        FROM index_lists AS list
                        LEFT JOIN index_members AS member ON member.index_code = list.code
                        GROUP BY list.code
                        """
                    )
                )
            }
        markets = {view.market.code: view for view in self.catalogue.describe_markets(now)}
        views = []
        for row in rows:
            record = PlaceRecord(**row._mapping)
            count = counts.get(component_list_of(record.index_symbol) or "", 0)
            views.append(
                PlaceView(
                    record,
                    None if record.market_code is None else markets.get(record.market_code),
                    components_status(record.index_name, count),
                    count,
                )
            )
        return views

    def place(self, mic: str, now: datetime) -> PlaceView:
        for view in self.places(now):
            if view.record.mic == mic:
                return view
        raise NotFoundError("PLACE_NOT_FOUND", f"Place inconnue : {mic}.")
