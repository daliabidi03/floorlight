package tn.esprit.floorlight.trading.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

/**
 * Ce qu'une stratégie en direct a décidé à une clôture, et pourquoi (« acheté parce que… »).
 *
 * @see LiveStrategy
 */
@Entity
@Immutable
@Table(name = "live_strategy_decisions")
public class LiveDecision {

    @Id
    private UUID id;

    @Column(name = "strategy_id")
    private UUID strategyId;

    @Column(name = "close_day")
    private LocalDate closeDay;

    @Column(name = "close_price")
    private BigDecimal closePrice;

    private String action;

    private String reason;

    @Column(name = "order_id")
    private UUID orderId;

    private String refusal;

    @Column(name = "decided_at")
    private Instant decidedAt;

    /** Réservé à JPA. */
    protected LiveDecision() {}

    public LiveDecision(
            UUID id,
            UUID strategyId,
            LocalDate closeDay,
            BigDecimal closePrice,
            String action,
            String reason,
            UUID orderId,
            String refusal,
            Instant decidedAt) {
        this.id = id;
        this.strategyId = strategyId;
        this.closeDay = closeDay;
        this.closePrice = closePrice;
        this.action = action;
        this.reason = reason;
        this.orderId = orderId;
        this.refusal = refusal;
        this.decidedAt = decidedAt;
    }

    public UUID id() {
        return id;
    }

    public LocalDate closeDay() {
        return closeDay;
    }

    public BigDecimal closePrice() {
        return closePrice;
    }

    public String action() {
        return action;
    }

    public String reason() {
        return reason;
    }

    public Optional<UUID> orderId() {
        return Optional.ofNullable(orderId);
    }

    public Optional<String> refusal() {
        return Optional.ofNullable(refusal);
    }

    public Instant decidedAt() {
        return decidedAt;
    }
}
