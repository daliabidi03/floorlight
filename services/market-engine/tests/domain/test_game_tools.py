"""Les outils du joueur (EXT-39, F-GAM-05 à F-GAM-07), avec des exemples calculés à la main."""

import math
from decimal import Decimal

import numpy as np
import pytest

from app.domain.game_tools import (
    GAME_SETTINGS,
    StrategyAction,
    fit_mean_reversion,
    one_way_cost,
    project,
    revealed_closes,
    strategy_advice,
    train_agent,
)

SEED = 20111004
COST = 0.001


def geometric(first: float, factor: float, count: int) -> list[Decimal]:
    return [Decimal(str(round(first * factor**index, 6))) for index in range(count)]


def test_only_the_sessions_already_played_are_read() -> None:
    closes = [{"LUMEN": Decimal(100 + session)} for session in range(20)]

    revealed = revealed_closes(closes, 4, "LUMEN")

    # Séances 0 à 4 : la séance 5 et les suivantes restent inconnues
    assert revealed == [Decimal(100), Decimal(101), Decimal(102), Decimal(103), Decimal(104)]


def test_the_cost_of_a_trade_is_half_the_spread_plus_the_commission() -> None:
    # Fourchette 10 pb, courtage 5 pb : 5 + 5 = 10 pb, soit 0,1 % du montant
    assert one_way_cost(Decimal(10), Decimal(5)) == pytest.approx(0.001)


def test_mean_reversion_is_found_by_hand() -> None:
    # X(t+1) = 2 + 0,8·X(t), sans bruit : b = 0,8, κ = -ln 0,8 = 0,2231, θ = 2 / 0,2 = 10
    prices = [20.0]
    for _ in range(6):
        prices.append(2 + 0.8 * prices[-1])

    fitted = fit_mean_reversion(np.array(prices))

    assert fitted is not None
    speed, mean, volatility = fitted
    assert speed == pytest.approx(-math.log(0.8))
    assert mean == pytest.approx(10.0)
    assert volatility == pytest.approx(0.0, abs=1e-9)


def test_a_steady_rise_has_no_mean_reversion() -> None:
    # Chaque cours vaut 1,01 fois le précédent : b = 1,01 > 1, aucun retour à la moyenne
    assert (
        fit_mean_reversion(np.array([float(price) for price in geometric(100, 1.01, 10)])) is None
    )


def test_models_wait_for_enough_sessions() -> None:
    projections = project(geometric(100, 1.01, 4), SEED)

    assert [projection.is_applicable for projection in projections] == [False, False, False]
    assert projections[0].explanation == "Encore 2 séances à jouer pour calibrer."


def test_models_give_a_range_that_is_the_same_for_the_same_seed() -> None:
    closes = [
        Decimal(price) for price in ("100", "101.5", "100.8", "102.2", "101.9", "103.4", "102.7")
    ]

    first = project(closes, SEED)
    again = project(closes, SEED)

    assert first == again
    for projection in first[:2]:
        assert projection.is_applicable
        low, median, high = projection.low, projection.median, projection.high
        assert low is not None and median is not None and high is not None
        assert low < median < high
        assert projection.loss_probability is not None
        assert 0 <= projection.loss_probability <= 1


def test_strategies_wait_until_their_indicators_exist() -> None:
    advice = strategy_advice(geometric(100, 1.01, 5), Decimal(0))

    assert [item.action for item in advice] == [StrategyAction.WAIT] * len(GAME_SETTINGS)
    # Moyennes de 3 et 8 séances : il en faut 9 jouées
    assert advice[0].explanation == "Il faut 9 séances jouées pour décider."


def test_strategies_decide_with_the_backtest_code() -> None:
    rising = geometric(100, 1.01, 12)

    decisions = {item.template_id: item.action for item in strategy_advice(rising, Decimal(0))}

    # Hausse régulière : la moyenne de 3 séances passe au-dessus de celle de 8, le momentum est
    # positif ; le RSI (100) n'est pas en survente, le cours n'est pas sous sa bande basse
    assert decisions == {
        "moving-average-crossover": StrategyAction.BUY,
        "momentum": StrategyAction.BUY,
        "rsi-reversal": StrategyAction.STAY_OUT,
        "mean-reversion": StrategyAction.STAY_OUT,
    }
    falling = geometric(100, 0.99, 12)
    held = {item.template_id: item.action for item in strategy_advice(falling, Decimal(10))}
    assert held["moving-average-crossover"] is StrategyAction.SELL
    assert held["momentum"] is StrategyAction.SELL


def test_the_agent_invests_in_a_steady_rise_and_stays_out_of_a_steady_fall() -> None:
    rising = train_agent(geometric(100, 1.01, 12), False, COST, SEED)
    falling = train_agent(geometric(100, 0.99, 12), True, COST, SEED)

    # +1 % par séance pour 0,1 % de frais : être investi rapporte ; -1 % par séance : sortir
    assert rising.should_invest is True
    assert falling.should_invest is False
    assert rising.agent_average_return is not None
    assert rising.agent_average_return > 0
    assert falling.agent_average_return is not None and falling.reference_average_return is not None
    assert falling.agent_average_return > falling.reference_average_return


def test_the_agent_waits_for_enough_sessions() -> None:
    advice = train_agent(geometric(100, 1.01, 3), False, COST, SEED)

    assert advice.is_applicable is False
    assert advice.should_invest is None


def test_without_a_jump_merton_says_it_is_the_gbm() -> None:
    # Une hausse régulière : aucun rendement à plus de 3 écarts-types de la moyenne
    merton = project(geometric(100, 1.01, 8), SEED)[1]

    assert merton.explanation.startswith("Aucune séance jouée n'est un saut")


def test_texts_read_like_the_screen() -> None:
    # Retour à la moyenne vers 10 : le point final reste un point, la virgule sert aux décimales
    prices = [Decimal(str(round(price, 6))) for price in (20, 18, 16.4, 15.12, 14.096, 13.2768)]
    reversion = project(prices, SEED)[2]
    assert reversion.explanation.endswith("séances.")
    assert "10,00" in reversion.explanation
    settings = strategy_advice(geometric(100, 1.01, 12), Decimal(0))[1].settings
    assert settings == "Période du RSI : 5 séances"
