"""Le registre des places du monde (EXT-24, EXT-25, ADR-043) : règles pures.

Une place est listée même quand Floorlight ne sait pas tout d'elle : ce qui manque est dit, jamais
comblé. Sans horaires, son état reste inconnu ; sans liste gratuite, ses composants ne sont pas là.
"""

from dataclasses import dataclass
from datetime import date
from enum import StrEnum

# L'indice Nikkei 225 n'a pas de liste libre : Floorlight suit le TOPIX Core30 (ADR-016 D1)
COMPONENT_LIST_OF_INDEX = {"N225": "TPXC30"}


class ComponentsStatus(StrEnum):
    IMPORTED = "IMPORTED"
    NO_FREE_LIST = "NO_FREE_LIST"
    NO_MAIN_INDEX = "NO_MAIN_INDEX"


@dataclass(frozen=True, slots=True)
class PlaceRecord:
    mic: str
    name: str
    iso_name: str
    country_code: str
    city: str
    timezone: str
    website: str | None
    is_wfe_member: bool
    market_code: str | None
    index_name: str | None
    index_symbol: str | None
    built_at: date


def component_list_of(index_symbol: str | None) -> str | None:
    """Le code de la liste de composants de cet indice, à chercher dans `index_lists`."""
    if index_symbol is None:
        return None
    return COMPONENT_LIST_OF_INDEX.get(index_symbol, index_symbol)


def components_status(index_name: str | None, component_count: int) -> ComponentsStatus:
    if component_count > 0:
        return ComponentsStatus.IMPORTED
    return ComponentsStatus.NO_FREE_LIST if index_name else ComponentsStatus.NO_MAIN_INDEX


def has_data(record: PlaceRecord, active_symbols: frozenset[str]) -> bool:
    """Une place a des données réelles et claires (EXT-66) : des instruments s'y négocient au
    catalogue, ou son indice principal y est suivi. Les autres restent au registre, pour les
    imports de l'administration, sans paraître à l'écran public."""
    if record.market_code is not None:
        return True
    return record.index_symbol is not None and record.index_symbol in active_symbols
