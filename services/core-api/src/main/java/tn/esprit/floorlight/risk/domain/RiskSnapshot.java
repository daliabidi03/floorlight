package tn.esprit.floorlight.risk.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Effet d'une exécution sur le risque du portefeuille (RSK-04) : indicateurs juste avant et juste
 * après, en ajout seul. Les statistiques de market-engine peuvent manquer (historique trop court,
 * service absent) ; la valeur et les parts sont toujours là.
 */
@Entity
@Table(name = "risk_snapshots")
public class RiskSnapshot {

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(name = "owner_id")
    private UUID ownerId;

    @Column(name = "execution_id")
    private UUID executionId;

    private String symbol;
    private String side;
    private BigDecimal quantity;

    @Column(name = "executed_at")
    private Instant executedAt;

    @Column(name = "measured_at")
    private Instant measuredAt;

    @Column(name = "value_before")
    private BigDecimal valueBefore;

    @Column(name = "value_after")
    private BigDecimal valueAfter;

    @Column(name = "exposure_before")
    private BigDecimal exposureBefore;

    @Column(name = "exposure_after")
    private BigDecimal exposureAfter;

    @Column(name = "weight_before")
    private BigDecimal weightBefore;

    @Column(name = "weight_after")
    private BigDecimal weightAfter;

    @Column(name = "var_ratio_before")
    private BigDecimal varRatioBefore;

    @Column(name = "var_ratio_after")
    private BigDecimal varRatioAfter;

    @Column(name = "var_amount_before")
    private BigDecimal varAmountBefore;

    @Column(name = "var_amount_after")
    private BigDecimal varAmountAfter;

    @Column(name = "volatility_before")
    private BigDecimal volatilityBefore;

    @Column(name = "volatility_after")
    private BigDecimal volatilityAfter;

    @Column(name = "diversification_before")
    private Integer diversificationBefore;

    @Column(name = "diversification_after")
    private Integer diversificationAfter;

    /** Réservé à JPA. */
    protected RiskSnapshot() {}

    /** Ce qui a été exécuté. */
    public record Trade(
            UUID portfolioId,
            UUID ownerId,
            UUID executionId,
            String symbol,
            String side,
            BigDecimal quantity,
            Instant executedAt) {}

    /** Un indicateur avant et après ; l'un ou l'autre peut manquer. */
    public record Change<T>(Optional<T> before, Optional<T> after) {

        public static <T> Change<T> none() {
            return new Change<>(Optional.empty(), Optional.empty());
        }
    }

    public static RiskSnapshot of(
            Trade trade,
            Composition before,
            Composition after,
            Change<BigDecimal> varRatio,
            Change<BigDecimal> varAmount,
            Change<BigDecimal> volatility,
            Change<Integer> diversification,
            Instant now) {
        RiskSnapshot snapshot = new RiskSnapshot();
        snapshot.id = UUID.randomUUID();
        snapshot.portfolioId = trade.portfolioId();
        snapshot.ownerId = trade.ownerId();
        snapshot.executionId = trade.executionId();
        snapshot.symbol = trade.symbol();
        snapshot.side = trade.side();
        snapshot.quantity = trade.quantity();
        snapshot.executedAt = trade.executedAt();
        snapshot.measuredAt = now;
        snapshot.valueBefore = before.totalValue();
        snapshot.valueAfter = after.totalValue();
        snapshot.exposureBefore = before.investedShare();
        snapshot.exposureAfter = after.investedShare();
        snapshot.weightBefore = before.positionWeight(trade.symbol());
        snapshot.weightAfter = after.positionWeight(trade.symbol());
        snapshot.varRatioBefore = varRatio.before().orElse(null);
        snapshot.varRatioAfter = varRatio.after().orElse(null);
        snapshot.varAmountBefore = varAmount.before().orElse(null);
        snapshot.varAmountAfter = varAmount.after().orElse(null);
        snapshot.volatilityBefore = volatility.before().orElse(null);
        snapshot.volatilityAfter = volatility.after().orElse(null);
        snapshot.diversificationBefore = diversification.before().orElse(null);
        snapshot.diversificationAfter = diversification.after().orElse(null);
        return snapshot;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public UUID executionId() {
        return executionId;
    }

    public String symbol() {
        return symbol;
    }

    public String side() {
        return side;
    }

    public BigDecimal quantity() {
        return quantity;
    }

    public Instant executedAt() {
        return executedAt;
    }

    public Change<BigDecimal> value() {
        return new Change<>(Optional.of(valueBefore), Optional.of(valueAfter));
    }

    public Change<BigDecimal> exposure() {
        return new Change<>(Optional.of(exposureBefore), Optional.of(exposureAfter));
    }

    public Change<BigDecimal> weight() {
        return new Change<>(Optional.of(weightBefore), Optional.of(weightAfter));
    }

    public Change<BigDecimal> varRatio() {
        return new Change<>(Optional.ofNullable(varRatioBefore), Optional.ofNullable(varRatioAfter));
    }

    public Change<BigDecimal> varAmount() {
        return new Change<>(Optional.ofNullable(varAmountBefore), Optional.ofNullable(varAmountAfter));
    }

    public Change<BigDecimal> volatility() {
        return new Change<>(Optional.ofNullable(volatilityBefore), Optional.ofNullable(volatilityAfter));
    }

    public Change<Integer> diversification() {
        return new Change<>(Optional.ofNullable(diversificationBefore), Optional.ofNullable(diversificationAfter));
    }
}
