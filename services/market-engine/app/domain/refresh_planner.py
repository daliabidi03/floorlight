"""Rafraîchissement par paliers des cotations chez Yahoo Finance (étape D, ADR-016 D10).

Une question toutes les 2 secondes au plus (ADR-010 D2), pour un millier d'instruments :
- **place ouverte** : par paquets de 20 (la limite de Yahoo), au plus toutes les 3 minutes ;
- **regardés** (une fiche, un portefeuille, un ordre en attente, signalés par core-api) : en plus
  des paquets, une question détaillée chacun, au plus toutes les 60 secondes (cours, plus haut,
  plus bas, volume du jour). Les paquets les gardent à jour même quand ils sont des centaines :
  680 instruments regardés le 10/11/2026 (positions des comptes de démonstration), chacun n'avait
  sa question détaillée que toutes les 45 minutes, et Coca-Cola gardait la clôture de la veille
  après l'ouverture de New York ;
- **place fermée** : une fois par heure (le dernier cours ne bouge plus) ;
- **laissés de côté** par la question groupée (aucun cours de 5 minutes ce jour-là) et sans vrai
  cours, ou dont le vrai cours a plus de 4 jours (valeur suspendue, retirée de la cote) : une
  question détaillée chacun, avant les regardés (ils sont rares, et les regardés, des centaines,
  ne leur laisseraient jamais la place) ; elle donne le dernier cours, même ancien, avec
  sa vraie heure (EXT-59). Les autres gardent leur dernier vrai cours jusqu'au paquet suivant
  (place pas encore ouverte, jour férié).

Le plus en retard passe d'abord ; un instrument jamais relevé est le plus en retard de tous.
"""

import math
from collections.abc import Callable, Sequence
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
    # Laissé de côté par la question groupée, sans vrai cours récent : question détaillée attendue
    needs_detail: bool = False


def batch_interval_of(state: RefreshState) -> timedelta:
    """Rythme des paquets, le même pour tous : regardé ou non, seule la place compte."""
    return OPEN_INTERVAL if state.is_open else CLOSED_INTERVAL


def interval_of(state: RefreshState) -> timedelta:
    """Rythme de l'instrument : celui de sa question détaillée s'il est regardé."""
    return WATCHED_INTERVAL if state.is_watched else batch_interval_of(state)


def overdue_seconds(
    state: RefreshState, now: datetime, interval: timedelta | None = None
) -> float | None:
    """Retard sur le prochain relevé prévu, en secondes (infini : jamais relevé) ; None s'il
    n'est pas encore dû. Sans `interval`, le rythme de l'instrument."""
    if state.last_refreshed is None:
        return math.inf
    planned = state.last_refreshed + (interval or interval_of(state))
    lateness = (now - planned).total_seconds()
    return lateness if lateness >= 0 else None


def _most_overdue(
    states: Sequence[RefreshState],
    now: datetime,
    interval_for: Callable[[RefreshState], timedelta] = interval_of,
) -> list[RefreshState]:
    due = [
        (lateness, state)
        for state in states
        if (lateness := overdue_seconds(state, now, interval_for(state))) is not None
    ]
    due.sort(key=lambda item: (-item[0], item[1].symbol))
    return [state for _, state in due]


def next_detailed(states: Sequence[RefreshState], now: datetime) -> RefreshState | None:
    """Pour une question détaillée : d'abord le premier de ceux qui l'attendent (laissés de côté
    par la question groupée, sans vrai cours récent), puis l'instrument regardé le plus en
    retard."""
    waiting = sorted(
        (state for state in states if state.needs_detail), key=lambda state: state.symbol
    )
    if waiting:
        return waiting[0]
    due = _most_overdue([state for state in states if state.is_watched], now)
    return due[0] if due else None


def next_batch(states: Sequence[RefreshState], now: datetime) -> list[RefreshState]:
    """Jusqu'à 20 instruments, regardés compris, les plus en retard d'abord, au rythme des
    paquets."""
    return _most_overdue(states, now, batch_interval_of)[:BATCH_SIZE]
