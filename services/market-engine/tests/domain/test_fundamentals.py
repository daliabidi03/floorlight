"""Ratios fondamentaux (F-ANA-06 à F-ANA-09), sur les comptes 2025 publiés, calculés à la main."""

from decimal import Decimal

import pytest

from app.domain.fundamentals import (
    FxRate,
    bank_leverage,
    convert,
    dividend_yield,
    gearing,
    net_debt,
    price_earnings_ratio,
    simple_growth,
)

EUR_USD = FxRate("EUR", "USD", Decimal("1.1650"))


class TestPriceEarningsRatio:
    def test_the_price_is_divided_by_the_diluted_earnings_per_share(self) -> None:
        # Coca-Cola 2025 : BPA dilué 3,04 USD ; au cours de 70,00 USD : 70 / 3,04 = 23,026 3
        assert price_earnings_ratio(Decimal("70.00"), Decimal("3.04")) == Decimal("23.0263")

    @pytest.mark.parametrize("loss", [Decimal("0"), Decimal("-1.25")])
    def test_without_earnings_there_is_no_ratio(self, loss: Decimal) -> None:
        assert price_earnings_ratio(Decimal("70.00"), loss) is None

    def test_earnings_published_in_another_currency_are_converted_first(self) -> None:
        # TotalEnergies 2025 : BPA dilué 5,78 USD, cours en EUR ; EUR/USD à 1,1650
        # 5,78 / 1,1650 = 4,961 373 EUR ; au cours de 55,00 EUR : 55 / 4,961 373 = 11,085 6
        eps_in_euros = convert(Decimal("5.78"), "USD", "EUR", EUR_USD)

        assert eps_in_euros.quantize(Decimal("0.000001")) == Decimal("4.961373")
        assert price_earnings_ratio(Decimal("55.00"), eps_in_euros) == Decimal("11.0856")


class TestConversion:
    def test_the_base_currency_is_multiplied_by_the_rate(self) -> None:
        assert convert(Decimal("10"), "EUR", "USD", EUR_USD) == Decimal("11.6500")

    def test_a_pair_that_does_not_cover_the_currencies_is_refused(self) -> None:
        with pytest.raises(ValueError, match="ne convertit pas"):
            convert(Decimal("10"), "GBP", "USD", EUR_USD)


def test_the_dividend_yield_is_the_dividend_over_the_price() -> None:
    # Coca-Cola : dividende versé en 2025 de 2,04 USD ; au cours de 70,00 USD : 2,914 %
    assert dividend_yield(Decimal("2.04"), Decimal("70.00")) == Decimal("0.0291")


class TestDebt:
    def test_net_debt_and_gearing(self) -> None:
        # Coca-Cola fin 2025, en millions d'USD : dette 1 551 + 1 822 + 42 119 = 45 492 ;
        # trésorerie 10 270 ; capitaux propres 32 169 → dette nette 35 222, endettement 109,49 %
        debt = Decimal(1551) + Decimal(1822) + Decimal(42119)
        net = net_debt(debt, Decimal(10270))

        assert net == Decimal(35222)
        assert gearing(net, Decimal(32169)) == Decimal("1.0949")

    def test_more_cash_than_debt_gives_a_negative_net_debt(self) -> None:
        # Airbus fin 2025, en millions d'EUR : dette 9 063 + 5 186 = 14 249 ; trésorerie 14 128
        assert net_debt(Decimal(14249), Decimal(14128)) == Decimal(121)
        assert net_debt(Decimal(10000), Decimal(14128)) == Decimal(-4128)

    def test_without_equity_there_is_no_gearing(self) -> None:
        assert gearing(Decimal(100), Decimal(0)) is None
        assert gearing(Decimal(100), Decimal(-5)) is None

    def test_a_bank_is_measured_by_its_leverage(self) -> None:
        # JPMorgan Chase fin 2025, en millions d'USD : actif 4 424 900, capitaux propres 362 438
        # 4 424 900 / 362 438 = 12,208 7 : 12,21 USD d'actifs pour 1 USD de fonds propres
        assert bank_leverage(Decimal(4424900), Decimal(362438)) == Decimal("12.2087")
        assert bank_leverage(Decimal(4424900), Decimal(0)) is None


class TestGrowth:
    def test_growth_is_a_simple_return_over_one_year(self) -> None:
        # 47 941 après 47 061 : 47 941 / 47 061 - 1 = 1,87 %
        assert simple_growth(Decimal(47941), Decimal(47061)) == Decimal("0.0187")

    def test_a_decline_is_negative(self) -> None:
        assert simple_growth(Decimal(90), Decimal(100)) == Decimal("-0.1000")

    def test_growth_from_a_loss_is_not_read(self) -> None:
        assert simple_growth(Decimal(50), Decimal(-20)) is None
        assert simple_growth(Decimal(50), Decimal(0)) is None
