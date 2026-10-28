"""Ce que le modèle exécute : un ordre, ou la part qui en reste."""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum


class OrderSide(StrEnum):
    BUY = "BUY"
    SELL = "SELL"


class OrderType(StrEnum):
    MARKET = "MARKET"
    LIMIT = "LIMIT"
    STOP = "STOP"
    STOP_LIMIT = "STOP_LIMIT"


@dataclass(frozen=True, slots=True)
class OrderToExecute:
    """Ordre à exécuter ; `quantity` est la quantité qui reste à exécuter.

    `is_stop_triggered` : vrai quand le seuil d'un ordre stop a déjà été franchi lors d'un passage
    précédent. L'ordre devient alors un ordre au marché (stop) ou à cours limité (stop-limite).
    """

    side: OrderSide
    order_type: OrderType
    quantity: Decimal
    limit_price: Decimal | None = None
    stop_price: Decimal | None = None
    is_stop_triggered: bool = False

    def __post_init__(self) -> None:
        if self.quantity <= 0:
            raise ValueError("la quantité à exécuter doit être strictement positive")
        if self.order_type in (OrderType.LIMIT, OrderType.STOP_LIMIT) and self.limit_price is None:
            raise ValueError(f"un ordre {self.order_type} demande un cours limite")
        if self.order_type in (OrderType.STOP, OrderType.STOP_LIMIT) and self.stop_price is None:
            raise ValueError(f"un ordre {self.order_type} demande un seuil de déclenchement")
