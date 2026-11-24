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
import org.hibernate.annotations.Immutable;
import tn.esprit.floorlight.market.LatestPrice;

/**
 * Une exécution (TRD-02) : prix, quantité, frais et horodatage, avec ce qui a servi à la calculer
 * (dernier prix, versions du modèle et de ses paramètres). En ajout seul (SEC-04).
 */
@Entity
@Immutable
@Table(name = "executions")
public class Execution {

    @Id
    private UUID id;

    @Column(name = "order_id")
    private UUID orderId;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    private String symbol;

    @Enumerated(EnumType.STRING)
    private OrderSide side;

    private BigDecimal quantity;

    private BigDecimal price;

    private String currency;

    private BigDecimal notional;

    private BigDecimal commission;

    @Column(name = "spread_cost")
    private BigDecimal spreadCost;

    @Column(name = "impact_cost")
    private BigDecimal impactCost;

    @Column(name = "reference_price")
    private BigDecimal referencePrice;

    @Column(name = "model_version")
    private String modelVersion;

    @Column(name = "parameters_version")
    private int parametersVersion;

    @Column(name = "executed_at")
    private Instant executedAt;

    /** La nature du prix donné au modèle (EXT-147) : simulé, rejoué, réel différé ou calculé. */
    @Column(name = "price_source")
    private String priceSource;

    /** L'instant de ce prix sur sa place (ADR-107 D1) ; vide avant EXT-240. */
    @Column(name = "price_quoted_at")
    private Instant priceQuotedAt;

    /** Réservé à JPA. */
    protected Execution() {}

    public static Execution of(
            UUID id,
            Order order,
            String currency,
            SimulatedFill fill,
            LatestPrice latest,
            SimulationOutcome outcome,
            Instant executedAt) {
        Execution execution = new Execution();
        execution.id = id;
        execution.orderId = order.id();
        execution.portfolioId = order.portfolioId();
        execution.symbol = order.symbol();
        execution.side = order.side();
        execution.quantity = fill.quantity();
        execution.price = fill.price();
        execution.currency = currency;
        execution.notional = fill.notional();
        execution.commission = fill.commission();
        execution.spreadCost = fill.spreadCost();
        execution.impactCost = fill.impactCost();
        execution.referencePrice = latest.price();
        execution.modelVersion = outcome.modelVersion();
        execution.parametersVersion = outcome.parametersVersion();
        execution.executedAt = executedAt;
        execution.priceSource = latest.source();
        execution.priceQuotedAt = latest.quotedAt();
        return execution;
    }

    public UUID id() {
        return id;
    }

    public UUID orderId() {
        return orderId;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public String symbol() {
        return symbol;
    }

    public OrderSide side() {
        return side;
    }

    public BigDecimal quantity() {
        return quantity;
    }

    public BigDecimal price() {
        return price;
    }

    public String currency() {
        return currency;
    }

    public BigDecimal notional() {
        return notional;
    }

    public BigDecimal commission() {
        return commission;
    }

    public BigDecimal spreadCost() {
        return spreadCost;
    }

    public BigDecimal impactCost() {
        return impactCost;
    }

    public BigDecimal referencePrice() {
        return referencePrice;
    }

    public String modelVersion() {
        return modelVersion;
    }

    public int parametersVersion() {
        return parametersVersion;
    }

    public Instant executedAt() {
        return executedAt;
    }

    /** {@code SIMULATED}, {@code HISTORICAL_REPLAY}, {@code REAL_DELAYED}, {@code COMPUTED_FROM_CURVE} ; vide avant EXT-147. */
    public Optional<String> priceSource() {
        return Optional.ofNullable(priceSource);
    }

    public Optional<Instant> priceQuotedAt() {
        return Optional.ofNullable(priceQuotedAt);
    }
}
