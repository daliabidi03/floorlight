"""La séance en deux nombres (tableau de bord, étape C) : les places ouvertes, et les instruments
que l'on peut négocier maintenant.

Une place ouverte peut coter des dizaines d'instruments ; un indice se suit sans se négocier.
Quand les horaires de séance sont ignorés (démonstration, CI), chaque instrument négociable l'est
à toute heure, comme pour l'exécution des ordres (`execution_service`).
"""

from dataclasses import dataclass
from datetime import datetime

from app.domain.instrument import Instrument, Market
from app.domain.trading_session import SessionState


@dataclass(frozen=True, slots=True)
class SessionSummary:
    open_places: int
    total_places: int
    tradable_now: int
    tradable_total: int
    is_schedule_enforced: bool


def summarize_session(
    markets: list[Market],
    instruments: list[Instrument],
    at: datetime,
    is_schedule_enforced: bool,
) -> SessionSummary:
    open_codes = {
        market.code
        for market in markets
        if market.schedule.status_at(at).state is SessionState.OPEN
    }
    tradable = [instrument for instrument in instruments if instrument.is_tradable]
    tradable_now = (
        tradable
        if not is_schedule_enforced
        else [instrument for instrument in tradable if instrument.market_code in open_codes]
    )
    return SessionSummary(
        open_places=len(open_codes),
        total_places=len(markets),
        tradable_now=len(tradable_now),
        tradable_total=len(tradable),
        is_schedule_enforced=is_schedule_enforced,
    )
