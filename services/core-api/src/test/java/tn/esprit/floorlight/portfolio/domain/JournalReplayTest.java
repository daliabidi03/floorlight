package tn.esprit.floorlight.portfolio.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * Le journal rejoué en états de fin de journée (UI-05) : 10 000 USD ouverts le 27/10 ; le 27, achat
 * de 10 AAPL pour 1 000 et 1 de frais ; le 28, vente des 10 pour 1 100 ; le 29, achat de 5 MSFT
 * pour 2 000, puis réinitialisation le même jour.
 */
class JournalReplayTest {

    private static final Instant OPENING = Instant.parse("2026-10-27T09:00:00Z");

    private final Portfolio portfolio = Portfolio.open(
            UUID.randomUUID(), UUID.randomUUID(), "Rejeu", ReferenceCurrency.USD, new BigDecimal("10000"), OPENING);
    private final List<PortfolioTransaction> journal =
            new ArrayList<>(List.of(PortfolioTransaction.initialCapital(UUID.randomUUID(), portfolio, OPENING)));

    private void trade(TransactionKind kind, String symbol, String quantity, String amount, String at) {
        BigDecimal value = new BigDecimal(amount);
        if (kind == TransactionKind.SELL) {
            portfolio.credit(value);
        } else {
            portfolio.debit(value);
        }
        ExecutionLine line = new ExecutionLine(
                UUID.randomUUID(),
                symbol,
                new BigDecimal(quantity),
                value.divide(new BigDecimal(quantity)),
                "USD",
                value,
                new ConversionTrace(BigDecimal.ONE, "USD", "aucune", Instant.parse(at)),
                Instant.parse(at));
        journal.add(PortfolioTransaction.ofExecution(
                UUID.randomUUID(),
                portfolio,
                kind,
                kind == TransactionKind.SELL ? value : value.negate(),
                line,
                "",
                null));
    }

    private void fee(String amount, String at) {
        trade(TransactionKind.FEE, "AAPL", "1", amount, at);
    }

    @Test
    void eachDayEndsWithItsCashAndQuantities() {
        trade(TransactionKind.BUY, "AAPL", "10", "1000", "2026-10-27T14:00:00Z");
        fee("1", "2026-10-27T14:00:00Z");
        trade(TransactionKind.SELL, "AAPL", "10", "1100", "2026-10-28T15:00:00Z");

        List<DayState> states = JournalReplay.dayStates(journal);

        assertThat(states).hasSize(2);
        // 27 : 10 000 - 1 000 - 1 = 8 999, 10 AAPL ; 28 : 8 999 + 1 100 = 10 099, plus rien
        assertThat(states.get(0).day()).isEqualTo(LocalDate.of(2026, 10, 27));
        assertThat(states.get(0).cash()).isEqualByComparingTo("8999");
        assertThat(states.get(0).quantities()).containsOnlyKeys("AAPL");
        assertThat(states.get(0).quantities().get("AAPL")).isEqualByComparingTo("10");
        assertThat(states.get(1).cash()).isEqualByComparingTo("10099");
        assertThat(states.get(1).quantities()).isEmpty();
    }

    @Test
    void aResetStartsAFreshHistory() {
        trade(TransactionKind.BUY, "AAPL", "10", "1000", "2026-10-27T14:00:00Z");
        trade(TransactionKind.BUY, "MSFT", "5", "2000", "2026-10-29T10:00:00Z");
        BigDecimal before = portfolio.cash();
        portfolio.reset(Instant.parse("2026-10-29T16:00:00Z"));
        journal.add(PortfolioTransaction.reset(
                UUID.randomUUID(), portfolio, before, Instant.parse("2026-10-29T16:00:00Z")));

        List<DayState> states = JournalReplay.dayStates(journal);

        assertThat(states).singleElement().satisfies(state -> {
            assertThat(state.day()).isEqualTo(LocalDate.of(2026, 10, 29));
            assertThat(state.cash()).isEqualByComparingTo("10000");
            assertThat(state.quantities()).isEqualTo(Map.of());
        });
    }
}
