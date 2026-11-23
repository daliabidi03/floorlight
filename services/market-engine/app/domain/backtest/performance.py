"""Les mesures de performance d'un backtest tirées de son journal d'ordres et de sa courbe de
valeur (EXT-237) : rien n'est recalculé autrement que par le moteur, tout se déduit de ce qu'il a
déjà produit.

- Positions refermées (F-STR-13) : taux de réussite, gagnantes et perdantes, gain et perte moyens,
  meilleure et pire position, facteur de profit. Appariement des achats et des ventes : F-STR-09.
- Rendement de chaque mois (F-STR-10).
- Série de drawdown (F-STR-14), dont le maximum est le drawdown maximal déjà publié (F-RSK-06).

Une position encore ouverte à la dernière séance n'est pas comptée : son résultat n'est pas
réalisé (sa valeur reste dans la courbe). Le ratio de Calmar n'est pas calculé : aucune
définition n'en est fixée dans le projet (période de mesure, annualisation).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.domain.backtest.engine import EquityPoint, Trade
from app.domain.backtest.explanation import monthly_changes, round_trips
from floorlight_execution_model import OrderSide


@dataclass(frozen=True, slots=True)
class PositionStatistics:
    """Montants dans la devise de cotation, nets de tous les coûts ; `None` : non défini (aucune
    position refermée, aucune perdante pour le facteur de profit…)."""

    closed_positions: int
    winning_positions: int
    losing_positions: int
    win_rate: float | None
    average_gain: Decimal | None
    average_loss: Decimal | None
    best_position: Decimal | None
    worst_position: Decimal | None
    profit_factor: float | None
    has_open_position: bool


@dataclass(frozen=True, slots=True)
class MonthlyReturn:
    """`last_day` : la dernière séance du mois dans la période ; rendement en fraction."""

    last_day: date
    simple_return: float


@dataclass(frozen=True, slots=True)
class BacktestPerformance:
    """`drawdown` : une valeur par point de la courbe, dans le même ordre (fraction positive)."""

    positions: PositionStatistics
    monthly_returns: tuple[MonthlyReturn, ...]
    drawdown: tuple[float, ...]


def measure_performance(
    capital: Decimal, equity: Sequence[EquityPoint], trades: Sequence[Trade]
) -> BacktestPerformance:
    return BacktestPerformance(
        positions=position_statistics(trades),
        monthly_returns=tuple(
            MonthlyReturn(day, change) for day, change in monthly_changes(equity, capital)
        ),
        drawdown=drawdown_series(capital, [point.value for point in equity]),
    )


def closed_position_results(trades: Sequence[Trade]) -> tuple[list[Decimal], bool]:
    """Le résultat net de chaque position refermée (somme de ses ventes, F-STR-09), et si une
    position reste ouverte à la fin."""
    results: list[Decimal] = []
    running = Decimal(0)
    for trip in round_trips(trades):
        running += trip.result
        if trip.is_closing:
            results.append(running)
            running = Decimal(0)
    bought = sum((trade.quantity for trade in trades if trade.side is OrderSide.BUY), Decimal(0))
    sold = sum((trade.quantity for trade in trades if trade.side is OrderSide.SELL), Decimal(0))
    return results, bought > sold


def position_statistics(trades: Sequence[Trade]) -> PositionStatistics:
    """F-STR-13. Gagnante : résultat > 0 ; perdante : < 0 ; un résultat nul n'est ni l'une ni
    l'autre mais compte dans les positions refermées."""
    results, has_open_position = closed_position_results(trades)
    gains = [result for result in results if result > 0]
    losses = [result for result in results if result < 0]
    total_loss = -sum(losses, Decimal(0))
    return PositionStatistics(
        closed_positions=len(results),
        winning_positions=len(gains),
        losing_positions=len(losses),
        win_rate=len(gains) / len(results) if results else None,
        average_gain=sum(gains, Decimal(0)) / len(gains) if gains else None,
        average_loss=-total_loss / len(losses) if losses else None,
        best_position=max(results) if results else None,
        worst_position=min(results) if results else None,
        profit_factor=float(sum(gains, Decimal(0)) / total_loss) if losses else None,
        has_open_position=has_open_position,
    )


def drawdown_series(capital: Decimal, closing_values: Sequence[Decimal]) -> tuple[float, ...]:
    """F-STR-14 : d_t = 1 - V_t / P_t, avec P_t le plus haut du capital de départ et des valeurs
    jusqu'à t. Son maximum est le drawdown maximal du backtest (F-RSK-06)."""
    peak = capital
    series: list[float] = []
    for value in closing_values:
        peak = max(peak, value)
        series.append(float(1 - value / peak) if peak > 0 else 0.0)
    return tuple(series)
