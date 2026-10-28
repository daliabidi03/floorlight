"""L'état du marché au moment d'exécuter : prix, liquidité, volatilité, séance."""

from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True, slots=True)
class MarketSnapshot:
    """Prix et liquidité d'un instrument à l'instant de l'exécution.

    - `price` : dernier prix (milieu de fourchette), dans la devise de cotation ;
    - `annual_volatility` : volatilité annuelle des rendements (0,24 = 24 %) ;
    - `average_daily_volume` : quantité échangée par jour en moyenne, en unités de l'instrument ;
    - `is_session_open` : faux si la place est fermée ; l'ordre attend alors l'ouverture.
    """

    price: Decimal
    tick_size: Decimal
    lot_size: Decimal
    annual_volatility: Decimal
    average_daily_volume: Decimal
    is_session_open: bool

    def __post_init__(self) -> None:
        if self.price <= 0:
            raise ValueError("le prix doit être strictement positif")
        if self.tick_size <= 0 or self.lot_size <= 0:
            raise ValueError("pas de cotation et quotité strictement positifs")
        if self.annual_volatility < 0 or self.average_daily_volume <= 0:
            raise ValueError("volatilité positive ou nulle, volume quotidien strictement positif")
