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


def open_market_codes(markets: list[Market], at: datetime) -> set[str]:
    return {
        market.code
        for market in markets
        if market.schedule.status_at(at).state is SessionState.OPEN
    }


def tradable_now(
    markets: list[Market],
    instruments: list[Instrument],
    at: datetime,
    is_schedule_enforced: bool,
) -> list[Instrument]:
    """Les instruments que l'on peut négocier à l'heure des marchés `at` : la même règle que
    l'exécution des ordres (filtre « Ouvert maintenant » de l'écran Marchés, ADR-022 D10)."""
    tradable = [instrument for instrument in instruments if instrument.is_tradable]
    if not is_schedule_enforced:
        return tradable
    open_codes = open_market_codes(markets, at)
    return [instrument for instrument in tradable if instrument.market_code in open_codes]


def summarize_session(
    markets: list[Market],
    instruments: list[Instrument],
    at: datetime,
    is_schedule_enforced: bool,
) -> SessionSummary:
    return SessionSummary(
        open_places=len(open_market_codes(markets, at)),
        total_places=len(markets),
        tradable_now=len(tradable_now(markets, instruments, at, is_schedule_enforced)),
        tradable_total=sum(1 for instrument in instruments if instrument.is_tradable),
        is_schedule_enforced=is_schedule_enforced,
    )
