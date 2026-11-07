package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Les habitudes lues dans les positions fermées (EXT-03, docs/formules.md, F-EXT-05 à F-EXT-07).
 * Chaque règle a un seuil et un minimum de positions écrits ici : sous ce minimum, le coach se tait.
 */
public record TradingHabits(
        int reviewedPositions, Overtrading overtrading, Disposition disposition, MissingStopLoss missingStopLoss) {

    static final int MIN_POSITIONS_FOR_FEE_SHARE = 5;
    static final double MAX_FEE_SHARE = 0.30;
    static final int MAX_POSITIONS_PER_WEEK = 10;
    static final int MIN_GAINS_AND_LOSSES = 3;
    static final double MIN_LOSS_TO_GAIN_HOLDING = 1.5;
    static final int MIN_POSITIONS_FOR_STOP_LOSS = 3;
    static final double MAX_UNPROTECTED_SHARE = 0.5;
    private static final Duration WEEK = Duration.ofDays(7);

    /**
     * Sur-trading.
     *
     * @param feeShare part des gains avant frais partie en frais ; vide sans aucun gain
     * @param busiestWeek le plus grand nombre de positions fermées en 7 jours glissants
     */
    public record Overtrading(HabitVerdict verdict, Optional<Double> feeShare, int busiestWeek) {}

    /**
     * Effet de disposition : garder ses pertes plus longtemps que ses gains.
     *
     * @param gainHours détention moyenne des positions gagnantes
     * @param lossHours détention moyenne des positions perdantes
     * @param gains nombre de positions gagnantes
     * @param losses nombre de positions perdantes
     */
    public record Disposition(HabitVerdict verdict, double gainHours, double lossHours, int gains, int losses) {}

    /**
     * Absence de stop-loss.
     *
     * @param unprotectedShare part des positions qu'aucun stop-loss n'a couvertes
     */
    public record MissingStopLoss(HabitVerdict verdict, double unprotectedShare) {}

    public static TradingHabits of(List<PositionReview> reviews) {
        return new TradingHabits(
                reviews.size(), overtradingOf(reviews), dispositionOf(reviews), missingStopLossOf(reviews));
    }

    private static Overtrading overtradingOf(List<PositionReview> reviews) {
        Optional<Double> feeShare = feeShareOf(reviews);
        int busiestWeek = busiestWeekOf(reviews);
        boolean isTooBusy = busiestWeek >= MAX_POSITIONS_PER_WEEK;
        if (isTooBusy) {
            return new Overtrading(HabitVerdict.DETECTED, feeShare, busiestWeek);
        }
        if (reviews.size() < MIN_POSITIONS_FOR_FEE_SHARE) {
            return new Overtrading(HabitVerdict.NOT_ENOUGH_DATA, feeShare, busiestWeek);
        }
        boolean isTooCostly = feeShare.filter(share -> share >= MAX_FEE_SHARE).isPresent();
        return new Overtrading(isTooCostly ? HabitVerdict.DETECTED : HabitVerdict.NOT_DETECTED, feeShare, busiestWeek);
    }

    private static Optional<Double> feeShareOf(List<PositionReview> reviews) {
        BigDecimal grossGains = reviews.stream()
                .map(PositionReview::grossPnl)
                .filter(gross -> gross.signum() > 0)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (grossGains.signum() == 0) {
            return Optional.empty();
        }
        BigDecimal fees = reviews.stream().map(PositionReview::fees).reduce(BigDecimal.ZERO, BigDecimal::add);
        return Optional.of(fees.divide(grossGains, MathContext.DECIMAL64).doubleValue());
    }

    private static int busiestWeekOf(List<PositionReview> reviews) {
        List<Instant> closings =
                reviews.stream().map(PositionReview::closedAt).sorted().toList();
        int busiest = 0;
        int first = 0;
        for (int last = 0; last < closings.size(); last++) {
            while (Duration.between(closings.get(first), closings.get(last)).compareTo(WEEK) >= 0) {
                first++;
            }
            busiest = Math.max(busiest, last - first + 1);
        }
        return busiest;
    }

    private static Disposition dispositionOf(List<PositionReview> reviews) {
        List<PositionReview> gains =
                reviews.stream().filter(PositionReview::isGain).toList();
        List<PositionReview> losses =
                reviews.stream().filter(PositionReview::isLoss).toList();
        double gainHours = meanHoldingHours(gains);
        double lossHours = meanHoldingHours(losses);
        return new Disposition(
                dispositionVerdict(gains.size(), losses.size(), gainHours, lossHours),
                gainHours,
                lossHours,
                gains.size(),
                losses.size());
    }

    private static HabitVerdict dispositionVerdict(int gains, int losses, double gainHours, double lossHours) {
        if (gains < MIN_GAINS_AND_LOSSES || losses < MIN_GAINS_AND_LOSSES) {
            return HabitVerdict.NOT_ENOUGH_DATA;
        }
        return lossHours >= gainHours * MIN_LOSS_TO_GAIN_HOLDING && lossHours > gainHours
                ? HabitVerdict.DETECTED
                : HabitVerdict.NOT_DETECTED;
    }

    private static double meanHoldingHours(List<PositionReview> reviews) {
        return reviews.stream()
                .mapToDouble(PositionReview::holdingHours)
                .average()
                .orElse(0);
    }

    private static MissingStopLoss missingStopLossOf(List<PositionReview> reviews) {
        long unprotected =
                reviews.stream().filter(review -> !review.hasStopLoss()).count();
        double share = reviews.isEmpty() ? 0 : (double) unprotected / reviews.size();
        if (reviews.size() < MIN_POSITIONS_FOR_STOP_LOSS) {
            return new MissingStopLoss(HabitVerdict.NOT_ENOUGH_DATA, share);
        }
        return new MissingStopLoss(
                share >= MAX_UNPROTECTED_SHARE ? HabitVerdict.DETECTED : HabitVerdict.NOT_DETECTED, share);
    }
}
