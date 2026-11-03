package tn.esprit.floorlight.challenges.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Score ajusté au risque et classement (F-ARN-01, ADR-026 D2), calculés à la main. */
class StandingTest {

    private static final BigDecimal CAPITAL = new BigDecimal("100000");
    private static final double PRECISION = 1e-9;

    private static List<BigDecimal> values(String... amounts) {
        return Arrays.stream(amounts).map(BigDecimal::new).toList();
    }

    @Test
    void aVolatilePortfolioPaysForItsDrawdown() {
        // 100 000 → 110 000 → 99 000 → 104 500 : +4,5 %, drawdown 11 000 / 110 000 = 10 %
        // score = 0,045 − 0,5 × 0,10 = −0,005
        Standing standing = Standing.of(CAPITAL, values("100000", "110000", "99000", "104500"));

        assertThat(standing.totalReturn()).isCloseTo(0.045, within(PRECISION));
        assertThat(standing.maxDrawdown()).isCloseTo(0.10, within(PRECISION));
        assertThat(standing.score()).isCloseTo(-0.005, within(PRECISION));
    }

    @Test
    void aSteadyPortfolioKeepsMostOfItsReturn() {
        // 100 000 → 102 000 → 101 000 → 103 000 : +3 %, drawdown 1 000 / 102 000 = 0,980 392 %
        // score = 0,03 − 0,5 × 0,009 803 92 = 0,025 098 04
        Standing standing = Standing.of(CAPITAL, values("100000", "102000", "101000", "103000"));

        assertThat(standing.maxDrawdown()).isCloseTo(1000.0 / 102000, within(PRECISION));
        assertThat(standing.score()).isCloseTo(0.03 - 0.5 * 1000.0 / 102000, within(PRECISION));
    }

    @Test
    void aDropFromTheStartCountsFromTheCapital() {
        // Aucun relevé au-dessus du capital : le plus haut est le capital ; 92 000 : −8 %, drawdown 8 %
        Standing standing = Standing.of(CAPITAL, values("95000", "92000"));

        assertThat(standing.totalReturn()).isCloseTo(-0.08, within(PRECISION));
        assertThat(standing.maxDrawdown()).isCloseTo(0.08, within(PRECISION));
        assertThat(standing.score()).isCloseTo(-0.12, within(PRECISION));
    }

    @Test
    void aPortfolioLeftInCashScoresZero() {
        Standing standing = Standing.of(CAPITAL, List.of());

        assertThat(standing.totalReturn()).isZero();
        assertThat(standing.maxDrawdown()).isZero();
        assertThat(standing.score()).isZero();
    }

    @Test
    void theRiskAdjustedScoreRanksBeforeTheRawReturn() {
        Instant early = Instant.parse("2026-11-03T09:00:00Z");
        UUID volatileOne = UUID.randomUUID();
        UUID steadyOne = UUID.randomUUID();
        UUID cashOnly = UUID.randomUUID();
        List<Leaderboard.Ranked> ranked = Leaderboard.rank(List.of(
                new Leaderboard.Participant(
                        volatileOne, early, Standing.of(CAPITAL, values("110000", "99000", "104500"))),
                new Leaderboard.Participant(
                        steadyOne, early.plusSeconds(60), Standing.of(CAPITAL, values("102000", "101000", "103000"))),
                new Leaderboard.Participant(cashOnly, early.plusSeconds(120), Standing.of(CAPITAL, List.of()))));

        // +3 % régulier (0,0251) avant le liquide (0) avant +4,5 % agité (−0,005)
        assertThat(ranked)
                .extracting(entry -> entry.participant().userId())
                .containsExactly(steadyOne, cashOnly, volatileOne);
        assertThat(ranked).extracting(Leaderboard.Ranked::rank).containsExactly(1, 2, 3);
    }

    @Test
    void tiesGoToTheHigherReturnThenToTheEarlierEntry() {
        Instant early = Instant.parse("2026-11-03T09:00:00Z");
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        UUID higherReturn = UUID.randomUUID();
        Standing same = new Standing(0.02, 0.0, 0.02);
        List<Leaderboard.Ranked> ranked = Leaderboard.rank(List.of(
                new Leaderboard.Participant(second, early.plusSeconds(30), same),
                new Leaderboard.Participant(first, early, same),
                new Leaderboard.Participant(higherReturn, early.plusSeconds(60), new Standing(0.04, 0.04, 0.02))));

        assertThat(ranked)
                .extracting(entry -> entry.participant().userId())
                .containsExactly(higherReturn, first, second);
    }
}
