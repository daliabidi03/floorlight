package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Les règles du coach (F-EXT-05 à F-EXT-07), avec des exemples calculés à la main. */
class TradingHabitsTest {

    private static final Instant START = Instant.parse("2026-01-05T09:00:00Z");
    private static final Duration ONE_MONTH = Duration.ofDays(30);

    private static PositionReview position(String realizedPnl, String fees, Duration holding, Instant closedAt) {
        return review(realizedPnl, fees, holding, closedAt, true);
    }

    private static PositionReview review(
            String realizedPnl, String fees, Duration holding, Instant closedAt, boolean hasStopLoss) {
        return new PositionReview(
                UUID.randomUUID(),
                "KO",
                BigDecimal.TEN,
                new BigDecimal("60"),
                new BigDecimal("62"),
                "USD",
                "USD",
                new BigDecimal(realizedPnl),
                new BigDecimal(fees),
                closedAt.minus(holding),
                closedAt,
                OrderSource.MANUAL,
                2,
                hasStopLoss);
    }

    /** Des positions espacées d'un mois : aucune semaine chargée. */
    private static List<PositionReview> calmPositions(int count, String realizedPnl, String fees, Duration holding) {
        List<PositionReview> reviews = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            reviews.add(position(realizedPnl, fees, holding, START.plus(ONE_MONTH.multipliedBy(index))));
        }
        return reviews;
    }

    @Test
    void feesTakingAThirdOfTheGainsAreOvertrading() {
        // 5 positions à 7 de net et 3 de frais : 15 de frais sur 50 de gains avant frais, soit 30 %
        TradingHabits.Overtrading found = TradingHabits.of(calmPositions(5, "7", "3", Duration.ofHours(4)))
                .overtrading();

        assertThat(found.feeShare()).hasValue(0.30);
        assertThat(found.verdict()).isEqualTo(HabitVerdict.DETECTED);
    }

    @Test
    void modestFeesAreNotOvertrading() {
        // 5 × 2 de frais sur 5 × 20 de gains avant frais : 10 %
        TradingHabits.Overtrading found = TradingHabits.of(calmPositions(5, "18", "2", Duration.ofHours(4)))
                .overtrading();

        assertThat(found.feeShare()).hasValue(0.10);
        assertThat(found.verdict()).isEqualTo(HabitVerdict.NOT_DETECTED);
    }

    @Test
    void fewPositionsSayNothingAboutFees() {
        TradingHabits.Overtrading found = TradingHabits.of(calmPositions(4, "7", "3", Duration.ofHours(4)))
                .overtrading();

        assertThat(found.verdict()).isEqualTo(HabitVerdict.NOT_ENOUGH_DATA);
    }

    @Test
    void tenPositionsClosedInAWeekAreOvertradingWhateverTheFees() {
        List<PositionReview> busy = new ArrayList<>();
        for (int index = 0; index < 10; index++) {
            busy.add(position("18", "2", Duration.ofHours(1), START.plus(Duration.ofHours(index * 16L))));
        }

        TradingHabits.Overtrading found = TradingHabits.of(busy).overtrading();

        assertThat(found.busiestWeek()).isEqualTo(10);
        assertThat(found.verdict()).isEqualTo(HabitVerdict.DETECTED);
    }

    @Test
    void theWeekIsSlidingNotACalendarWeek() {
        // Six le samedi, six le lundi d'après : deux semaines du calendrier, mais douze en 2 jours.
        // La treizième arrive 7 jours après le samedi, qui sort alors de la fenêtre
        Instant saturday = Instant.parse("2026-01-10T12:00:00Z");
        Instant monday = saturday.plus(Duration.ofDays(2));
        List<PositionReview> reviews = new ArrayList<>();
        for (int index = 0; index < 6; index++) {
            reviews.add(position("1", "0", Duration.ofHours(1), saturday));
            reviews.add(position("1", "0", Duration.ofHours(1), monday));
        }
        reviews.add(position("1", "0", Duration.ofHours(1), saturday.plus(Duration.ofDays(7))));
        Collections.shuffle(reviews);

        assertThat(TradingHabits.of(reviews).overtrading().busiestWeek()).isEqualTo(12);
    }

    @Test
    void withoutAnyGainThereIsNoFeeShare() {
        TradingHabits.Overtrading found = TradingHabits.of(calmPositions(5, "-10", "1", Duration.ofHours(4)))
                .overtrading();

        assertThat(found.feeShare()).isEmpty();
        assertThat(found.verdict()).isEqualTo(HabitVerdict.NOT_DETECTED);
    }

    @Test
    void lossesKeptLongerThanGainsAreTheDispositionEffect() {
        // Gains gardés 4 h, pertes gardées 8 h : 2 fois plus longtemps, au-delà de 1,5
        List<PositionReview> reviews = new ArrayList<>(calmPositions(3, "5", "0", Duration.ofHours(4)));
        reviews.addAll(calmPositions(3, "-5", "0", Duration.ofHours(8)));

        TradingHabits.Disposition found = TradingHabits.of(reviews).disposition();

        assertThat(found.gainHours()).isCloseTo(4, within(1e-9));
        assertThat(found.lossHours()).isCloseTo(8, within(1e-9));
        assertThat(found.verdict()).isEqualTo(HabitVerdict.DETECTED);
    }

    @Test
    void lossesCutAsFastAsGainsAreNotTheDispositionEffect() {
        List<PositionReview> reviews = new ArrayList<>(calmPositions(3, "5", "0", Duration.ofHours(8)));
        reviews.addAll(calmPositions(3, "-5", "0", Duration.ofHours(8)));

        assertThat(TradingHabits.of(reviews).disposition().verdict()).isEqualTo(HabitVerdict.NOT_DETECTED);
    }

    @Test
    void theRatioAtOneAndAHalfIsDetected() {
        List<PositionReview> reviews = new ArrayList<>(calmPositions(3, "5", "0", Duration.ofHours(4)));
        reviews.addAll(calmPositions(3, "-5", "0", Duration.ofHours(6)));

        assertThat(TradingHabits.of(reviews).disposition().verdict()).isEqualTo(HabitVerdict.DETECTED);
    }

    @Test
    void theDispositionEffectNeedsGainsAndLosses() {
        List<PositionReview> reviews = new ArrayList<>(calmPositions(8, "5", "0", Duration.ofHours(4)));
        reviews.addAll(calmPositions(2, "-5", "0", Duration.ofHours(40)));

        assertThat(TradingHabits.of(reviews).disposition().verdict()).isEqualTo(HabitVerdict.NOT_ENOUGH_DATA);
    }

    @Test
    void halfThePositionsWithoutStopLossIsAHabit() {
        List<PositionReview> reviews = new ArrayList<>(calmPositions(2, "5", "0", Duration.ofHours(4)));
        reviews.add(review("5", "0", Duration.ofHours(4), START, false));
        reviews.add(review("5", "0", Duration.ofHours(4), START, false));

        TradingHabits.MissingStopLoss found = TradingHabits.of(reviews).missingStopLoss();

        assertThat(found.unprotectedShare()).isEqualTo(0.5);
        assertThat(found.verdict()).isEqualTo(HabitVerdict.DETECTED);
    }

    @Test
    void oneForgottenStopLossInFourIsNotAHabit() {
        List<PositionReview> reviews = new ArrayList<>(calmPositions(3, "5", "0", Duration.ofHours(4)));
        reviews.add(review("5", "0", Duration.ofHours(4), START, false));

        assertThat(TradingHabits.of(reviews).missingStopLoss().verdict()).isEqualTo(HabitVerdict.NOT_DETECTED);
    }

    @Test
    void nothingToReviewSaysNothing() {
        TradingHabits habits = TradingHabits.of(List.of());

        assertThat(habits.reviewedPositions()).isZero();
        assertThat(habits.overtrading().verdict()).isEqualTo(HabitVerdict.NOT_ENOUGH_DATA);
        assertThat(habits.disposition().verdict()).isEqualTo(HabitVerdict.NOT_ENOUGH_DATA);
        assertThat(habits.missingStopLoss().verdict()).isEqualTo(HabitVerdict.NOT_ENOUGH_DATA);
    }
}
