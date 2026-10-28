package tn.esprit.floorlight.risk.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * Une limite de risque dépassée (RSK-04, ADR-012 D17) : ouverte au premier contrôle qui la trouve
 * dépassée, suivie à chaque contrôle, refermée quand la mesure repasse sous le seuil. Une seule
 * ouverte à la fois par limite et par cible.
 */
@Entity
@Table(name = "risk_alerts")
public class RiskAlert {

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(name = "owner_id")
    private UUID ownerId;

    @Enumerated(EnumType.STRING)
    private RiskLimitKind kind;

    /** Instrument, classe d'actifs ou devise ; vide pour la VaR du portefeuille. */
    private String subject;

    @Enumerated(EnumType.STRING)
    private LimitSeverity severity;

    private BigDecimal threshold;

    @Column(name = "observed_at_opening")
    private BigDecimal observedAtOpening;

    @Column(name = "latest_observed")
    private BigDecimal latestObserved;

    @Enumerated(EnumType.STRING)
    private AlertCause cause;

    @Column(name = "opened_at")
    private Instant openedAt;

    @Column(name = "checked_at")
    private Instant checkedAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "acknowledged_at")
    private Instant acknowledgedAt;

    /** Un accusé de lecture pendant un contrôle n'est jamais effacé : le contrôle recommence. */
    @Version
    private Long version;

    /** Réservé à JPA. */
    protected RiskAlert() {}

    public static RiskAlert open(UUID portfolioId, UUID ownerId, LimitBreach breach, AlertCause cause, Instant now) {
        RiskAlert alert = new RiskAlert();
        alert.id = UUID.randomUUID();
        alert.portfolioId = portfolioId;
        alert.ownerId = ownerId;
        alert.kind = breach.rule().kind();
        alert.subject = breach.subject().orElse(null);
        alert.severity = breach.rule().severity();
        alert.threshold = breach.rule().threshold();
        alert.observedAtOpening = breach.observed();
        alert.latestObserved = breach.observed();
        alert.cause = cause;
        alert.openedAt = now;
        alert.checkedAt = now;
        return alert;
    }

    /** Même limite, même cible. */
    public boolean concerns(LimitBreach breach) {
        return kind == breach.rule().kind()
                && Objects.equals(subject, breach.subject().orElse(null));
    }

    /** Toujours dépassée : la dernière mesure et la règle du moment (elle a pu être modifiée). */
    public void stillBreached(LimitBreach breach, Instant now) {
        latestObserved = breach.observed();
        threshold = breach.rule().threshold();
        severity = breach.rule().severity();
        checkedAt = now;
    }

    public void resolve(Instant now) {
        resolvedAt = now;
        checkedAt = now;
    }

    public boolean isOpen() {
        return resolvedAt == null;
    }

    public UUID id() {
        return id;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public UUID ownerId() {
        return ownerId;
    }

    public RiskLimitKind kind() {
        return kind;
    }

    public Optional<String> subject() {
        return Optional.ofNullable(subject);
    }

    public LimitSeverity severity() {
        return severity;
    }

    public BigDecimal threshold() {
        return threshold;
    }

    public BigDecimal observedAtOpening() {
        return observedAtOpening;
    }

    public BigDecimal latestObserved() {
        return latestObserved;
    }

    public AlertCause cause() {
        return cause;
    }

    public Instant openedAt() {
        return openedAt;
    }

    public Instant checkedAt() {
        return checkedAt;
    }

    public Optional<Instant> resolvedAt() {
        return Optional.ofNullable(resolvedAt);
    }

    public Optional<Instant> acknowledgedAt() {
        return Optional.ofNullable(acknowledgedAt);
    }
}
