"""Le duel sur une crise réelle (EXT-02, F-EXT-09) : le même capital, le classement à la fin."""

from dataclasses import dataclass

# Sous ce nombre de points d'écart, personne n'a vraiment gagné
TIE_POINTS = 0.001
PLAYER = "Vous"


class DuelRefusedError(Exception):
    """market-engine refuse : la partie n'est pas finie, ou n'est pas une crise réelle."""


class DuelRunNotFoundError(Exception):
    pass


@dataclass(frozen=True)
class DuelContext:
    code: str
    title: str
    capital: float
    currency: str
    first_day: str
    last_day: str
    symbol: str
    player_value: float
    player_return: float
    reference_value: float
    reference_return: float


@dataclass(frozen=True)
class Standing:
    rank: int
    name: str
    final_value: float
    total_return: float


def ranking(results: list[tuple[str, float, float]]) -> list[Standing]:
    """(nom, valeur finale, rendement), du meilleur au moins bon ; une égalité partage son rang."""
    ordered = sorted(results, key=lambda item: -item[2])
    standings: list[Standing] = []
    for index, (name, value, total_return) in enumerate(ordered):
        is_tied = bool(standings) and standings[-1].total_return - total_return < TIE_POINTS
        rank = standings[-1].rank if is_tied else index + 1
        standings.append(Standing(rank, name, value, total_return))
    return standings


def duel_sentence(player_return: float, agent_return: float, agent_name: str) -> str:
    gap = player_return - agent_return
    points = f"{abs(gap) * 100:.1f}".replace(".", ",")
    if abs(gap) < TIE_POINTS:
        return f"Égalité avec {agent_name} : moins de 0,1 point d'écart."
    if gap > 0:
        return f"Vous battez {agent_name} de {points} points."
    return f"{agent_name} vous bat de {points} points."


def agent_sentence(trades: int, exposure: float, agent_name: str) -> str:
    """Ce que l'agent a fait, sans dire qu'il a eu raison."""
    share = round(exposure * 100)
    if trades == 0:
        return f"{agent_name} n'a jamais acheté : il a gardé ses liquidités."
    changes = "une fois" if trades == 1 else f"{trades} fois"
    return (
        f"{agent_name} a changé de position {changes} et a été investi sur {share} % des séances."
    )
