package tn.esprit.floorlight.portfolio.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.BusinessException;

class PortfolioTest {

    private static final Instant NOW = Instant.parse("2026-10-28T14:00:00Z");
    private static final UUID OWNER = UUID.randomUUID();

    private static Portfolio open(String capital) {
        return Portfolio.open(
                UUID.randomUUID(), OWNER, " Croissance ", ReferenceCurrency.EUR, new BigDecimal(capital), NOW);
    }

    @Test
    void aNewPortfolioHoldsItsInitialCapitalInCash() {
        Portfolio portfolio = open("100000");

        assertThat(portfolio.name()).isEqualTo("Croissance");
        assertThat(portfolio.cash()).isEqualByComparingTo("100000.00");
        assertThat(portfolio.cash().scale()).isEqualTo(2);
        assertThat(portfolio.isOwnedBy(OWNER)).isTrue();
    }

    @Test
    void theInitialCapitalStaysWithinItsBounds() {
        assertThatThrownBy(() -> open("99.99"))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", "INITIAL_CAPITAL_OUT_OF_RANGE");
        assertThatThrownBy(() -> open("1000000000.01")).isInstanceOf(BusinessException.class);
    }

    @Test
    void cashIsDebitedAndCreditedToTheCent() {
        Portfolio portfolio = open("1000");

        // 1 000 − 333,335 = 666,665 → 666,66 (au plus proche pair) ; + 0,005 → 666,665 → 666,66
        assertThat(portfolio.debit(new BigDecimal("333.335"))).isEqualByComparingTo("666.66");
        assertThat(portfolio.credit(new BigDecimal("0.005"))).isEqualByComparingTo("666.66");
    }

    @Test
    void cashNeverGoesBelowZero() {
        Portfolio portfolio = open("1000");

        assertThatThrownBy(() -> portfolio.debit(new BigDecimal("1000.01")))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", "INSUFFICIENT_CASH")
                .hasMessageContaining("1000.01 EUR");
        assertThat(portfolio.cash()).isEqualByComparingTo("1000.00");
    }

    @Test
    void aResetBringsTheInitialCapitalBack() {
        Portfolio portfolio = open("1000");
        portfolio.debit(new BigDecimal("400"));

        portfolio.reset(NOW.plusSeconds(60));

        assertThat(portfolio.cash()).isEqualByComparingTo("1000.00");
        assertThat(portfolio.resetAt()).contains(NOW.plusSeconds(60));
    }

    @Test
    void aResetIsWrittenInTheJournalAsTheCashBroughtBack() {
        Portfolio portfolio = open("1000");
        portfolio.debit(new BigDecimal("400"));
        BigDecimal before = portfolio.cash();
        portfolio.reset(NOW);

        PortfolioTransaction transaction = PortfolioTransaction.reset(UUID.randomUUID(), portfolio, before, NOW);

        assertThat(transaction.kind()).isEqualTo(TransactionKind.RESET);
        assertThat(transaction.amount()).isEqualByComparingTo("400.00");
        assertThat(transaction.cashAfter()).isEqualByComparingTo("1000.00");
    }

    @Test
    void aNameHasOneToSixtyCharacters() {
        assertThatThrownBy(() -> open("1000").rename("   "))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", "PORTFOLIO_NAME_INVALID");
        assertThatThrownBy(() -> open("1000").rename("x".repeat(61))).isInstanceOf(BusinessException.class);
    }

    @Test
    void aCompetitionPortfolioTradesOnlyDuringTheCompetitionAndIsNeverReset() {
        Instant opensAt = NOW.plusSeconds(3600);
        Instant closesAt = opensAt.plusSeconds(86_400);
        Portfolio portfolio = Portfolio.openForCompetition(
                UUID.randomUUID(),
                OWNER,
                "Concours : novembre",
                ReferenceCurrency.USD,
                new BigDecimal("100000"),
                NOW,
                opensAt,
                closesAt);

        assertThat(portfolio.kind()).isEqualTo(PortfolioKind.COMPETITION);
        assertThat(portfolio.isTradingOpenAt(opensAt.minusSeconds(1))).isFalse();
        assertThat(portfolio.isTradingOpenAt(opensAt)).isTrue();
        assertThat(portfolio.isTradingOpenAt(closesAt.minusSeconds(1))).isTrue();
        assertThat(portfolio.isTradingOpenAt(closesAt)).isFalse();
        assertThatThrownBy(() -> portfolio.reset(opensAt))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", "COMPETITION_PORTFOLIO_RESET");
        assertThat(open("1000").isTradingOpenAt(NOW)).isTrue();
        assertThat(open("1000").kind()).isEqualTo(PortfolioKind.PERSONAL);
    }

    @Test
    void anExamplePortfolioTradesAndResetsLikeAPersonalOne() {
        Portfolio example = Portfolio.openExample(UUID.randomUUID(), OWNER, NOW);

        assertThat(example.kind()).isEqualTo(PortfolioKind.EXAMPLE);
        assertThat(example.name()).isEqualTo("Portefeuille d'exemple");
        assertThat(example.cash()).isEqualByComparingTo("100000.00");
        assertThat(example.isTradingOpenAt(NOW)).isTrue();
        example.debit(new BigDecimal("2500"));
        example.reset(NOW.plusSeconds(60));
        assertThat(example.cash()).isEqualByComparingTo("100000.00");
    }
}
