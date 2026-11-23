"""Le rapport expliqué d'un backtest (EXT-34), sur un exemple calculé à la main.

Capital 10 000 USD. Deux positions de 10 titres, chaque ordre payant 1 de courtage ; les prix
sont les prix exécutés, fourchette et impact (1 par ordre) déjà compris, comme dans le moteur :
seul le courtage s'ajoute (EXT-237 : ils étaient comptés une seconde fois).
- achat à 100 le 05/01 (coût 1 001), vente à 110 le 10/02 (1 100 - 1) : 1 099 - 1 001 = +98 ;
- achat à 105 le 02/03 (coût 1 051), vente à 100 le 20/03 (1 000 - 1) : 999 - 1 051 = -52.
Fins de mois : 10 050 (janvier : +0,5 %), 10 096 (février : +0,46 %), 10 042 (mars : -0,53 %).
Plus forte baisse : 1 - 10 042 / 10 096 = 0,53 %, du 27/02 au 31/03, jamais reprise.
Coûts : 4 + 4 = 8 USD, 0,08 % du capital ; sans eux : (10 042 + 8) / 10 000 - 1 = +0,5 %.
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.domain.backtest.engine import EquityPoint, Trade, TradeReason
from app.domain.backtest.explanation import (
    conclusion_of,
    deepest_drawdown,
    explain_strategy,
    monthly_changes,
    round_trips,
)
from app.domain.backtest.metrics import BacktestMetrics
from floorlight_execution_model import OrderSide

CAPITAL = Decimal("10000")


def trade(day: date, side: OrderSide, price: str) -> Trade:
    notional = Decimal(price) * 10
    return Trade(
        day=day,
        side=side,
        reason=TradeReason.ENTRY if side is OrderSide.BUY else TradeReason.EXIT,
        quantity=Decimal(10),
        price=Decimal(price),
        notional=notional,
        commission=Decimal(1),
        spread_cost=Decimal("0.5"),
        impact_cost=Decimal("0.5"),
    )


def metrics(total_return: float, max_drawdown: float, final_value: str) -> BacktestMetrics:
    return BacktestMetrics(
        final_value=Decimal(final_value),
        total_return=total_return,
        annualized_return=None,
        annualized_volatility=None,
        sharpe_ratio=None,
        max_drawdown=max_drawdown,
        trade_count=4,
        fees_paid=Decimal(4),
        execution_costs=Decimal(4),
        trading_days=60,
    )


@dataclass(frozen=True)
class Run:
    name: str
    metrics: BacktestMetrics
    equity: tuple[EquityPoint, ...]
    trades: tuple[Trade, ...]


TRADES = (
    trade(date(2026, 1, 5), OrderSide.BUY, "100"),
    trade(date(2026, 2, 10), OrderSide.SELL, "110"),
    trade(date(2026, 3, 2), OrderSide.BUY, "105"),
    trade(date(2026, 3, 20), OrderSide.SELL, "100"),
)
EQUITY = (
    EquityPoint(date(2026, 1, 30), Decimal("10050"), Decimal("9048"), Decimal(10)),
    EquityPoint(date(2026, 2, 27), Decimal("10096"), Decimal("10096"), Decimal(0)),
    EquityPoint(date(2026, 3, 31), Decimal("10042"), Decimal("10042"), Decimal(0)),
)
STRATEGY = Run("Croisement", metrics(0.0042, 0.005349, "10042"), EQUITY, TRADES)
REFERENCE = Run("Achat-conservation", metrics(0.08, 0.12, "10800"), EQUITY, ())


def test_closed_positions_are_matched_at_average_cost_net_of_every_cost() -> None:
    trips = round_trips(TRADES)

    assert [trip.result for trip in trips] == [Decimal("98"), Decimal("-52")]
    assert trips[0].entry_price == Decimal("100.1")
    assert [trip.is_closing for trip in trips] == [True, True]
    assert (trips[1].entry_day, trips[1].exit_day) == (date(2026, 3, 2), date(2026, 3, 20))


def test_each_month_is_measured_from_the_end_of_the_previous_one() -> None:
    changes = monthly_changes(EQUITY, CAPITAL)

    assert [round(change, 4) for _, change in changes] == [0.005, 0.0046, -0.0053]


def test_the_deepest_drawdown_says_its_peak_its_trough_and_that_it_never_recovered() -> None:
    drawdown = deepest_drawdown(EQUITY)

    assert drawdown is not None
    assert round(drawdown.depth, 4) == 0.0053
    assert (drawdown.peak_day, drawdown.trough_day) == (date(2026, 2, 27), date(2026, 3, 31))
    assert drawdown.recovery_day is None
    assert drawdown.is_invested_at_trough is False


def test_every_sentence_comes_from_the_numbers() -> None:
    sections = {
        section.title: section.sentences
        for section in explain_strategy(STRATEGY, REFERENCE, CAPITAL, "USD")
    }

    assert sections["Face à l'achat-conservation"][0] == (
        "Croisement finit à +0,4 %, contre +8,0 % pour l'achat-conservation : 7,6 points de moins."
    )
    assert sections["Meilleure et pire opération"] == (
        "2 positions refermées, dont 1 gagnante.",
        "Meilleure opération : achetée le 05/01/2026 à 100,10, revendue le 10/02/2026 à 110,00, "
        "+98,00 USD après frais.",
        "Pire opération : achetée le 02/03/2026 à 105,10, revendue le 20/03/2026 à 100,00, "
        "\u221252,00 USD après frais.",
    )
    assert sections["Périodes décisives"] == (
        "Le mois le plus favorable : janvier 2026 (+0,5 %) ; le plus défavorable : mars 2026 "
        "(\u22120,5 %).",
    )
    assert sections["Effet des frais"][1] == (
        "Sans eux, le rendement aurait été d'environ +0,5 % au lieu de +0,4 %."
    )
    assert sections["Origine de la plus forte baisse"][0] == (
        "La plus forte baisse, 0,5 %, va du sommet du 27/02/2026 au creux du 31/03/2026 ; "
        "la stratégie était alors en liquidités."
    )


def test_the_conclusion_follows_its_written_rule() -> None:
    assert conclusion_of(STRATEGY, REFERENCE).startswith(
        "Croisement a moins rapporté que garder le titre, mais a mieux protégé le capital"
    )
    riskier = Run("Momentum", metrics(0.20, 0.30, "12000"), EQUITY, TRADES)
    assert "au prix de baisses plus fortes" in conclusion_of(riskier, REFERENCE)
    close = Run("Proche", metrics(0.085, 0.10, "10850"), EQUITY, TRADES)
    assert "à peu près autant que garder le titre, avec des baisses moins fortes" in (
        conclusion_of(close, REFERENCE)
    )
    assert conclusion_of(STRATEGY, None).endswith("ce n'est pas une promesse pour l'avenir.")
