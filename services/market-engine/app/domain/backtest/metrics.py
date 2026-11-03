"""Les mesures d'un backtest (ANA-05) : celles du risque d'un portefeuille (F-RSK-01, F-RSK-05,
F-RSK-06), appliquées à sa courbe de valeur, plus le rendement annualisé (F-STR-02) et le compte
des transactions et des coûts (F-STR-03).

Taux sans risque du Sharpe : 0 (ADR-021). Le taux du jour serait une donnée que la période testée
ne connaissait pas, et un même taux pour toutes les stratégies ne change pas leur classement.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

from app.domain.backtest.engine import StrategyRun
from app.domain.risk_metrics import (
    TRADING_DAYS_PER_YEAR,
    annualized_volatility,
    max_drawdown,
    sharpe_ratio,
    simple_returns,
)

RISK_FREE_RATE = 0.0


@dataclass(frozen=True, slots=True)
class BacktestMetrics:
    """- rendements en fractions (0,12 = +12 %) ; drawdown positif (0,25 = baisse de 25 %) ;
    - `fees_paid` : frais de courtage ; `execution_costs` : fourchette et impact de marché."""

    final_value: Decimal
    total_return: float
    annualized_return: float | None
    annualized_volatility: float | None
    sharpe_ratio: float | None
    max_drawdown: float
    trade_count: int
    fees_paid: Decimal
    execution_costs: Decimal
    trading_days: int


class CostedTrade(Protocol):
    """Ce qu'une exécution coûte : courtage, fourchette, impact de marché."""

    @property
    def commission(self) -> Decimal: ...

    @property
    def spread_cost(self) -> Decimal: ...

    @property
    def impact_cost(self) -> Decimal: ...


def compute_metrics(capital: Decimal, run: StrategyRun) -> BacktestMetrics:
    """La courbe commence au capital de départ, puis une valeur par séance (clôture)."""
    return measure_curve(capital, [point.value for point in run.equity], run.trades)


def measure_curve(
    capital: Decimal, closing_values: Sequence[Decimal], trades: Sequence[CostedTrade]
) -> BacktestMetrics:
    """Les mesures d'une courbe de valeur (une par séance, à la clôture) et de ses exécutions :
    celles d'un backtest d'un instrument comme celles du trading de paires (ADR-024 D4)."""
    values = [float(capital), *(float(value) for value in closing_values)]
    returns = simple_returns(values)
    total_return = values[-1] / values[0] - 1
    return BacktestMetrics(
        final_value=closing_values[-1],
        total_return=total_return,
        annualized_return=annualized_return(total_return, returns.size),
        annualized_volatility=annualized_volatility(returns),
        sharpe_ratio=sharpe_ratio(returns, RISK_FREE_RATE),
        max_drawdown=max_drawdown(values),
        trade_count=len(trades),
        fees_paid=sum((trade.commission for trade in trades), Decimal(0)),
        execution_costs=sum(
            (trade.spread_cost + trade.impact_cost for trade in trades), Decimal(0)
        ),
        trading_days=len(closing_values),
    )


def annualized_return(total_return: float, days: int) -> float | None:
    """Rendement annuel composé (F-STR-02) : (1 + R)^(252 / n) - 1 ; aucun si la valeur finale
    est nulle ou s'il n'y a aucune séance."""
    if days == 0 or total_return <= -1:
        return None
    return float((1 + total_return) ** (TRADING_DAYS_PER_YEAR / days) - 1)
