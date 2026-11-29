package tn.esprit.floorlight.commandcenter.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.util.Optional;

/**
 * Un ordre à cours limité ou une protection près de son seuil (F-DSH-02, EXT-243, B.4) : l'écart
 * entre le dernier cours et le seuil, en part du dernier cours. À 3 % ou moins, il entre au Radar.
 */
public final class TriggerProximity {

    /** Au plus 3 % du dernier cours : la demande d'EXT-243 (B.4). */
    public static final BigDecimal NEAR_RATIO = new BigDecimal("0.03");

    private static final MathContext RATIO_PRECISION = MathContext.DECIMAL64;

    public enum Trigger {
        LIMIT,
        STOP_LOSS,
        TAKE_PROFIT
    }

    /** @param distanceRatio |dernier cours − seuil| / dernier cours */
    public record NearTrigger(
            String symbol,
            Trigger trigger,
            Optional<String> side,
            Optional<BigDecimal> quantity,
            BigDecimal triggerPrice,
            BigDecimal lastPrice,
            double distanceRatio) {}

    private TriggerProximity() {}

    /** |dernier cours − seuil| / dernier cours ; aucun écart sans dernier cours positif. */
    public static Optional<BigDecimal> distanceRatio(BigDecimal triggerPrice, BigDecimal lastPrice) {
        if (lastPrice.signum() <= 0) {
            return Optional.empty();
        }
        return Optional.of(lastPrice.subtract(triggerPrice).abs().divide(lastPrice, RATIO_PRECISION));
    }

    /** Le seuil s'il est à 3 % ou moins du dernier cours. */
    public static Optional<NearTrigger> near(
            String symbol,
            Trigger trigger,
            Optional<String> side,
            Optional<BigDecimal> quantity,
            BigDecimal triggerPrice,
            BigDecimal lastPrice) {
        return distanceRatio(triggerPrice, lastPrice)
                .filter(distance -> distance.compareTo(NEAR_RATIO) <= 0)
                .map(distance -> new NearTrigger(
                        symbol, trigger, side, quantity, triggerPrice, lastPrice, distance.doubleValue()));
    }
}
