"""Séances et coûts écrits à la main pour les tests du backtest."""

from collections.abc import Sequence
from datetime import date, timedelta
from decimal import Decimal

from app.domain.backtest.engine import DailyBar, InstrumentCosts
from floorlight_execution_model import ExecutionParameters

FIRST_DAY = date(2026, 1, 5)


def bars_of(*prices: tuple[float, float]) -> list[DailyBar]:
    """Une séance par couple (ouverture, clôture), un jour après l'autre."""
    return [
        DailyBar(FIRST_DAY + timedelta(days=index), Decimal(str(open_)), Decimal(str(close)))
        for index, (open_, close) in enumerate(prices)
    ]


def closing_bars(closes: Sequence[float]) -> list[DailyBar]:
    """Séances dont l'ouverture est la clôture de la veille (sans écart de nuit)."""
    opens = [closes[0], *closes[:-1]]
    return bars_of(*zip(opens, closes, strict=True))


def costs(
    spread_bps: str = "20",
    commission_bps: str = "10",
    impact_coefficient: str = "0",
    max_participation: str = "1",
    daily_volume: str = "1000000",
) -> InstrumentCosts:
    """Coûts d'une action fictive : pas de 0,01, lots de 1, sans impact par défaut."""
    return InstrumentCosts(
        parameters=ExecutionParameters(
            spread_bps=Decimal(spread_bps),
            commission_bps=Decimal(commission_bps),
            impact_coefficient=Decimal(impact_coefficient),
            max_participation=Decimal(max_participation),
            default_annual_volatility=Decimal("0.2"),
            default_daily_volume=Decimal(daily_volume),
        ),
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        annual_volatility=Decimal("0.2"),
        average_daily_volume=Decimal(daily_volume),
    )
