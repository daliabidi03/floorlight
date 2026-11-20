"""Les canaux d'une banque européenne (F-ST-32), calculés à la main."""

import pytest

from app.domain.eba_channels import Channel, exposure_channels, pre_provision_profit
from app.domain.stress_scenarios import ShockVariable

ITEMS = {
    "RISK_EXPOSURE": 1000.0,
    "INTEREST_INCOME": 100.0,
    "INTEREST_EXPENSE": 40.0,
    "NET_FEES": 20.0,
    "OTHER_INCOME": 5.0,
    "ADMINISTRATIVE_EXPENSES": 45.0,
    "DEPRECIATION": 5.0,
}
EXPOSURES = {
    "CORPORATE": 400.0,
    "MORTGAGE": 300.0,
    "RETAIL": 100.0,
    "SOVEREIGN_DURATION_FR": 200.0,
    # Un émetteur sans trajectoire de taux : celle du pays de la banque
    "SOVEREIGN_DURATION_XX": 100.0,
    "MARKET_RWA": 50.0,
    "OPERATIONAL_RWA": 120.0,
    "EXPOSURE_SA": 600.0,
    "EXPOSURE_IRB": 400.0,
}
HOME = {
    ShockVariable.GDP_GROWTH: (-3.0, -2.0, 1.0),
    ShockVariable.COLLATERAL_VALUE: (-5.0, -10.0, -12.0),
    ShockVariable.UNEMPLOYMENT: (1.0, 2.0, 1.5),
    ShockVariable.EQUITY_MARKET: (-40.0, -30.0, -20.0),
    ShockVariable.POLICY_RATE: (0.2, 0.4, 0.3),
}
PATHS = {"DE": HOME, "FR": {ShockVariable.POLICY_RATE: (0.5, 1.0, 0.8)}}


def test_each_channel_by_hand() -> None:
    channels = exposure_channels(ITEMS, EXPOSURES, HOME, PATHS, chain_depletion=3.3)

    assert channels[Channel.CHAIN] == 3.3
    # 400 / 1 000 x (3 + 2 - 1) = 1,6
    assert channels[Channel.CORPORATE] == pytest.approx(1.6)
    # 300 / 1 000 x 12 = 3,6
    assert channels[Channel.MORTGAGE] == pytest.approx(3.6)
    # 100 / 1 000 x 2 = 0,2
    assert channels[Channel.RETAIL] == pytest.approx(0.2)
    # (200 x 1,0 / 100 + 100 x 0,4 / 100) / 1 000 x 100 = (2 + 0,4) / 10 = 0,24 point
    assert channels[Channel.SOVEREIGN] == pytest.approx(0.24)
    # 50 / 1 000 x 40 = 2,0
    assert channels[Channel.MARKET] == pytest.approx(2.0)
    assert channels[Channel.OPERATIONAL] == pytest.approx(12.0)
    # Résultat avant provisions : 100 - 40 + 20 + 5 - 45 - 5 = 35 ; x 3 / 1 000 x 100 = 10,5
    assert pre_provision_profit(ITEMS) == pytest.approx(35.0)
    assert channels[Channel.EARNINGS] == pytest.approx(-10.5)
    assert channels[Channel.INTERNAL_MODELS] == pytest.approx(40.0)


def test_a_falling_rate_never_counts_as_a_gain_on_bonds() -> None:
    falling = {**HOME, ShockVariable.POLICY_RATE: (-0.5, -1.0, -0.8)}
    channels = exposure_channels(ITEMS, EXPOSURES, falling, {"DE": falling}, chain_depletion=0)
    assert channels[Channel.SOVEREIGN] == 0.0


def test_a_bank_without_published_exposures_has_only_its_chain_and_earnings() -> None:
    channels = exposure_channels(ITEMS, {}, HOME, PATHS, chain_depletion=2.0)
    assert channels[Channel.CORPORATE] == 0.0
    assert channels[Channel.SOVEREIGN] == 0.0
    assert channels[Channel.INTERNAL_MODELS] == 0.0
    assert channels[Channel.EARNINGS] == pytest.approx(-10.5)
