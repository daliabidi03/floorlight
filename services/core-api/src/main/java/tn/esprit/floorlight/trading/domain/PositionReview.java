package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Une position fermée, vue par le coach de débriefing (EXT-03).
 *
 * @param realizedPnl P&L réalisé, frais compris, dans la devise du portefeuille
 * @param fees frais payés pendant sa vie, dans la devise du portefeuille
 * @param exitSource ce qui a fermé la position : l'utilisateur ou une protection
 * @param hasStopLoss un stop-loss ou un stop suiveur l'a couverte à un moment de sa vie
 */
public record PositionReview(
        UUID positionId,
        String symbol,
        BigDecimal quantity,
        BigDecimal entryPrice,
        BigDecimal exitPrice,
        String currency,
        String referenceCurrency,
        BigDecimal realizedPnl,
        BigDecimal fees,
        Instant openedAt,
        Instant closedAt,
        OrderSource exitSource,
        int executionCount,
        boolean hasStopLoss) {

    private static final double SECONDS_PER_HOUR = 3600;

    public boolean isGain() {
        return realizedPnl.signum() > 0;
    }

    public boolean isLoss() {
        return realizedPnl.signum() < 0;
    }

    /** Ce que la position a gagné avant de payer ses frais. */
    public BigDecimal grossPnl() {
        return realizedPnl.add(fees);
    }

    public double holdingHours() {
        return Duration.between(openedAt, closedAt).getSeconds() / SECONDS_PER_HOUR;
    }
}
