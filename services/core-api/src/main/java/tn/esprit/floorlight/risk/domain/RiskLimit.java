package tn.esprit.floorlight.risk.domain;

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

/** Une limite de risque réglée par le propriétaire d'un portefeuille (RSK-03, ADR-012 D14). */
@Entity
@Table(name = "risk_limits")
public class RiskLimit {

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Enumerated(EnumType.STRING)
    private RiskLimitKind kind;

    /** Instrument, classe d'actifs ou devise ; vide : la règle générale du type. */
    private String target;

    private BigDecimal threshold;

    @Enumerated(EnumType.STRING)
    private LimitSeverity severity;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /** Réservé à JPA. */
    protected RiskLimit() {}

    public static RiskLimit of(UUID portfolioId, LimitRule rule, Instant now) {
        RiskLimit limit = new RiskLimit();
        limit.id = UUID.randomUUID();
        limit.portfolioId = portfolioId;
        limit.kind = rule.kind();
        limit.target = rule.target().orElse(null);
        limit.threshold = rule.threshold();
        limit.severity = rule.severity();
        limit.updatedAt = now;
        return limit;
    }

    public LimitRule rule() {
        return new LimitRule(kind, Optional.ofNullable(target), threshold, severity);
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
