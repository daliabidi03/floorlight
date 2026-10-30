"""Rafraîchissement par paliers des cotations chez Yahoo Finance (étape D, ADR-016 D10).

Une question toutes les 2 secondes au plus (ADR-010 D2), pour un millier d'instruments :
- **regardés** (une fiche, un portefeuille, un ordre en attente, signalés par core-api) : une
  question détaillée chacun, au plus toutes les 60 secondes (cours, plus haut, plus bas, volume
  du jour) ;
- **place ouverte** : par paquets de 20 (la limite de Yahoo), au plus toutes les 3 minutes ;
- **place fermée** : une fois par heure (le dernier cours ne bouge plus).

Le plus en retard passe d'abord ; un instrument jamais relevé est le plus en retard de tous.
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta

WATCHED_INTERVAL = timedelta(seconds=60)
OPEN_INTERVAL = timedelta(minutes=3)
CLOSED_INTERVAL = timedelta(hours=1)
BATCH_SIZE = 20


@dataclass(frozen=True, slots=True)
class RefreshState:
    """Où en est un instrument : regardé ou non, place ouverte ou non, dernier relevé."""

    symbol: str
    is_watched: bool
    is_open: bool
    last_refreshed: datetime | None


def interval_of(state: RefreshState) -> timedelta:
    if state.is_watched:
        return WATCHED_INTERVAL
    return OPEN_INTERVAL if state.is_open else CLOSED_INTERVAL


def overdue_seconds(state: RefreshState, now: datetime) -> float | None:
    """Retard sur le prochain relevé prévu, en secondes (infini : jamais relevé) ; None s'il
    n'est pas encore dû."""
    if state.last_refreshed is None:
        return math.inf
    lateness = (now - (state.last_refreshed + interval_of(state))).total_seconds()
    return lateness if lateness >= 0 else None


def _most_overdue(states: Sequence[RefreshState], now: datetime) -> list[RefreshState]:
    due = [
        (lateness, state)
        for state in states
        if (lateness := overdue_seconds(state, now)) is not None
    ]
    due.sort(key=lambda item: (-item[0], item[1].symbol))
    return [state for _, state in due]


def next_detailed(states: Sequence[RefreshState], now: datetime) -> RefreshState | None:
    """L'instrument regardé le plus en retard, pour une question détaillée."""
    watched = [state for state in states if state.is_watched]
    due = _most_overdue(watched, now)
    return due[0] if due else None


def next_batch(states: Sequence[RefreshState], now: datetime) -> list[RefreshState]:
    """Jusqu'à 20 instruments non regardés, les plus en retard d'abord."""
    unwatched = [state for state in states if not state.is_watched]
    return _most_overdue(unwatched, now)[:BATCH_SIZE]
