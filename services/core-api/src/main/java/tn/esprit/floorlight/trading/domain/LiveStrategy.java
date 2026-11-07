package tn.esprit.floorlight.trading.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Une stratégie branchée sur un portefeuille et un instrument (EXT-16). Ses règles sont celles de
 * son backtest ; son capital est exprimé dans la devise de l'instrument, comme celui du backtest.
 */
@Entity
@Table(name = "live_strategies")
public class LiveStrategy {

    @Id
    private UUID id;

    @Column(name = "owner_id")
    private UUID ownerId;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    private String symbol;

    private String name;

    private String rules;

    @Column(name = "allocated_capital")
    private BigDecimal allocatedCapital;

    private String currency;

    @Enumerated(EnumType.STRING)
    private LiveStrategyStatus status;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "stopped_at")
    private Instant stoppedAt;

    /** Réservé à JPA. */
    protected LiveStrategy() {}

    public static LiveStrategy start(
            UUID id,
            UUID ownerId,
            UUID portfolioId,
            String symbol,
            String name,
            String rules,
            BigDecimal allocatedCapital,
            String currency,
            Instant now) {
        LiveStrategy strategy = new LiveStrategy();
        strategy.id = id;
        strategy.ownerId = ownerId;
        strategy.portfolioId = portfolioId;
        strategy.symbol = symbol;
        strategy.name = name;
        strategy.rules = rules;
        strategy.allocatedCapital = allocatedCapital;
        strategy.currency = currency;
        strategy.status = LiveStrategyStatus.RUNNING;
        strategy.startedAt = now;
        return strategy;
    }

    /** Arrêter ne vend rien : la position reste dans le portefeuille, à son propriétaire de décider. */
    public void stop(Instant now) {
        status = LiveStrategyStatus.STOPPED;
        stoppedAt = now;
    }

    public boolean isRunning() {
        return status == LiveStrategyStatus.RUNNING;
    }

    public UUID id() {
        return id;
    }

    public UUID ownerId() {
        return ownerId;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public String symbol() {
        return symbol;
    }

    public String name() {
        return name;
    }

    public String rules() {
        return rules;
    }

    public BigDecimal allocatedCapital() {
        return allocatedCapital;
    }

    public String currency() {
        return currency;
    }

    public LiveStrategyStatus status() {
        return status;
    }

    public Instant startedAt() {
        return startedAt;
    }

    public Optional<Instant> stoppedAt() {
        return Optional.ofNullable(stoppedAt);
    }
}
