package tn.esprit.floorlight.challenges.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/** Les défis vérifiés sur un historique daté (ADR-026 D5), à la main. */
class ChallengeEvaluatorTest {

    private static final Instant DAY_ONE = Instant.parse("2026-11-02T09:00:00Z");

    private static Instant day(int number) {
        return DAY_ONE.plusSeconds(86_400L * (number - 1));
    }

    private static ChallengeProgress progressOf(AccountHistory history, Challenge challenge) {
        return ChallengeEvaluator.evaluate(history).stream()
                .filter(progress -> progress.challenge() == challenge)
                .findFirst()
                .orElseThrow();
    }

    @Test
    void aNewAccountHasEveryChallengeAheadOfIt() {
        List<ChallengeProgress> all = ChallengeEvaluator.evaluate(new AccountHistory(Map.of()));

        assertThat(all).hasSize(Challenge.values().length);
        assertThat(all).allSatisfy(progress -> {
            assertThat(progress.progress()).isZero();
            assertThat(progress.isCompleted()).isFalse();
        });
    }

    @Test
    void theTenthExecutedOrderInTimeOrderDatesTheChallenge() {
        // Dix ordres exécutés, donnés dans le désordre : le 1er est du jour 1, le 10e du jour 10
        List<Instant> orders = IntStream.rangeClosed(1, 10)
                .map(number -> 11 - number)
                .mapToObj(ChallengeEvaluatorTest::day)
                .toList();
        AccountHistory history = new AccountHistory(Map.of(Measure.EXECUTED_ORDERS, orders));

        assertThat(progressOf(history, Challenge.FIRST_TRADE).achievedAt()).isEqualTo(day(1));
        assertThat(progressOf(history, Challenge.TEN_TRADES).achievedAt()).isEqualTo(day(10));
        assertThat(progressOf(history, Challenge.TEN_TRADES).progress()).isEqualTo(10);
    }

    @Test
    void nineOrdersAreNineTenthsAndFirstTradeCapsAtOne() {
        List<Instant> orders = IntStream.rangeClosed(1, 9)
                .mapToObj(ChallengeEvaluatorTest::day)
                .toList();
        AccountHistory history = new AccountHistory(Map.of(Measure.EXECUTED_ORDERS, orders));

        ChallengeProgress ten = progressOf(history, Challenge.TEN_TRADES);
        assertThat(ten.progress()).isEqualTo(9);
        assertThat(ten.isCompleted()).isFalse();
        assertThat(progressOf(history, Challenge.FIRST_TRADE).progress()).isEqualTo(1);
    }

    @Test
    void threeAssetClassesOutOfFourLeaveTheFourMarketsOpen() {
        AccountHistory three =
                new AccountHistory(Map.of(Measure.ASSET_CLASSES_BOUGHT, List.of(day(3), day(1), day(2))));
        AccountHistory four =
                new AccountHistory(Map.of(Measure.ASSET_CLASSES_BOUGHT, List.of(day(3), day(1), day(7), day(2))));

        assertThat(progressOf(three, Challenge.FOUR_MARKETS).progress()).isEqualTo(3);
        assertThat(progressOf(three, Challenge.FOUR_MARKETS).isCompleted()).isFalse();
        assertThat(progressOf(four, Challenge.FOUR_MARKETS).achievedAt()).isEqualTo(day(7));
    }

    @Test
    void learningMilestonesFillTheirOwnChallenges() {
        AccountHistory history = new AccountHistory(Map.of(
                Measure.LESSONS_READ, List.of(day(1), day(2), day(3), day(4), day(5), day(6)),
                Measure.LESSON_QUIZZES_PASSED, List.of(day(2), day(4)),
                Measure.EVALUATIONS_PASSED, List.of(day(9))));

        assertThat(progressOf(history, Challenge.FIVE_LESSONS).achievedAt()).isEqualTo(day(5));
        assertThat(progressOf(history, Challenge.THREE_QUIZZES).progress()).isEqualTo(2);
        assertThat(progressOf(history, Challenge.FINAL_EXAM).achievedAt()).isEqualTo(day(9));
        assertThat(progressOf(history, Challenge.SAFETY_NET).isCompleted()).isFalse();
    }
}
