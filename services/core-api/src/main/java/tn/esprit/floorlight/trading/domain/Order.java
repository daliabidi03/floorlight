package tn.esprit.floorlight.trading.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.market.PriceMode;

/**
 * Ordre d'achat ou de vente (TRD-01) et sa vie : en attente, exécuté en une ou plusieurs fois,
 * refusé, annulé ou expiré. Les montants des exécutions sont dans {@code executions} ; l'ordre
 * garde la quantité exécutée et son prix moyen.
 */
@Entity(name = "TradingOrder")
@Table(name = "orders")
public class Order {

    /** Une raison tient en une phrase : celle d'une note de journal de trading. */
    public static final int MAX_NOTE_LENGTH = 280;

    private static final int PRICE_SCALE = 10;

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(name = "owner_id")
    private UUID ownerId;

    @Column(name = "idempotency_key")
    private UUID idempotencyKey;

    private String symbol;

    @Enumerated(EnumType.STRING)
    private OrderSide side;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_type")
    private OrderType type;

    private BigDecimal quantity;

    @Column(name = "filled_quantity")
    private BigDecimal filledQuantity;

    @Column(name = "average_fill_price")
    private BigDecimal averageFillPrice;

    @Column(name = "limit_price")
    private BigDecimal limitPrice;

    @Column(name = "stop_price")
    private BigDecimal stopPrice;

    @Column(name = "is_stop_triggered")
    private boolean isStopTriggered;

    @Enumerated(EnumType.STRING)
    @Column(name = "time_in_force")
    private TimeInForce timeInForce;

    @Enumerated(EnumType.STRING)
    private OrderStatus status;

    @Column(name = "status_reason")
    private String statusReason;

    @Column(name = "status_detail")
    private String statusDetail;

    /** Pourquoi l'ordre a été passé, écrit par son auteur (EXT-76) ; vide s'il n'a rien écrit. */
    @Column(name = "note")
    private String note;

    @Enumerated(EnumType.STRING)
    private OrderSource source;

    /** Le feu des limites revérifiées au passage (EXT-147) ; vide pour une protection. */
    @Column(name = "risk_light")
    private String riskLight;

    /**
     * Le mode du prix au passage de l'ordre (ADR-107 D2) : l'ordre ne s'exécute qu'avec un prix de ce
     * mode. Vide pour un ordre passé avant l'ADR-107 : il attend alors un prix réel.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "price_mode")
    private PriceMode priceMode;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Verrou optimiste : une annulation et une exécution simultanées ne s'écrasent pas. Vide avant
     * le premier enregistrement (l'ordre est alors inséré, jamais fusionné).
     */
    @Version
    private Long version;

    /** Réservé à JPA. */
    protected Order() {}

    /**
     * Nouvel ordre, en attente.
     *
     * @param expiresAt clôture de la séance pour un ordre « jour » ; ignorée sinon
     */
    public static Order place(
            UUID id,
            UUID portfolioId,
            UUID ownerId,
            UUID idempotencyKey,
            OrderTicket ticket,
            OrderSource source,
            Instant expiresAt,
            Instant now) {
        Order order = new Order();
        order.id = id;
        order.portfolioId = portfolioId;
        order.ownerId = ownerId;
        order.idempotencyKey = idempotencyKey;
        order.symbol = ticket.symbol();
        order.side = ticket.side();
        order.type = ticket.type();
        order.quantity = ticket.quantity();
        order.filledQuantity = BigDecimal.ZERO;
        order.limitPrice = ticket.hasLimit() ? ticket.limitPrice() : null;
        order.stopPrice = ticket.hasStop() ? ticket.stopPrice() : null;
        order.timeInForce = ticket.timeInForce();
        order.status = OrderStatus.PENDING;
        order.source = source;
        order.expiresAt = ticket.timeInForce() == TimeInForce.DAY ? expiresAt : null;
        order.createdAt = now;
        order.updatedAt = now;
        return order;
    }

    /**
     * Le marché ne permet pas d'exécuter maintenant : l'ordre attend, et dit pourquoi. Rend faux si
     * rien ne change (même raison, même seuil) : l'ordre reste alors tel quel, version comprise, pour
     * qu'une modification préparée par son propriétaire ne soit pas refusée à tort.
     */
    public boolean waitFor(String reason, String detail, boolean stopTriggered, Instant now) {
        requireActive();
        if (reason.equals(statusReason) && detail.equals(statusDetail) && stopTriggered == isStopTriggered) {
            return false;
        }
        statusReason = reason;
        statusDetail = detail;
        isStopTriggered = stopTriggered;
        updatedAt = now;
        return true;
    }

    /**
     * Vrai si, à ce prix, le modèle d'exécution laisserait à coup sûr l'ordre attendre pour la raison
     * déjà enregistrée : inutile de l'interroger à chaque cours. Le prix payé n'est jamais meilleur
     * que le cours (l'écart s'y ajoute à l'achat, s'en retire à la vente) ; le stop compare le cours
     * lui-même. Le modèle reste seul juge dès que le cours atteint le seuil (ADR-002 D7).
     */
    public boolean keepsWaitingAt(BigDecimal price) {
        if (WaitReason.STOP_NOT_TRIGGERED.name().equals(statusReason)) {
            return side == OrderSide.BUY ? price.compareTo(stopPrice) < 0 : price.compareTo(stopPrice) > 0;
        }
        if (WaitReason.LIMIT_NOT_REACHED.name().equals(statusReason)) {
            return side == OrderSide.BUY ? price.compareTo(limitPrice) > 0 : price.compareTo(limitPrice) < 0;
        }
        return false;
    }

    /** Une exécution : quantité exécutée et prix moyen mis à jour. */
    public void recordFill(BigDecimal fillQuantity, BigDecimal fillPrice, boolean stopTriggered, Instant now) {
        requireActive();
        if (fillQuantity.signum() <= 0 || fillQuantity.compareTo(remainingQuantity()) > 0) {
            throw new IllegalArgumentException("quantité exécutée hors de l'ordre : " + fillQuantity);
        }
        averageFillPrice = averageFillPrice == null
                ? fillPrice
                : filledQuantity
                        .multiply(averageFillPrice)
                        .add(fillQuantity.multiply(fillPrice))
                        .divide(filledQuantity.add(fillQuantity), PRICE_SCALE, RoundingMode.HALF_EVEN);
        filledQuantity = filledQuantity.add(fillQuantity);
        isStopTriggered = stopTriggered;
        status = remainingQuantity().signum() == 0 ? OrderStatus.FILLED : OrderStatus.PARTIALLY_FILLED;
        statusReason = null;
        statusDetail = null;
        updatedAt = now;
    }

    /** Refusé : la suite de l'ordre ne s'exécutera pas (ce qui est déjà exécuté le reste). */
    public void reject(String reason, String detail, Instant now) {
        finish(OrderStatus.REJECTED, reason, detail, now);
    }

    public void cancel(String reason, String detail, Instant now) {
        finish(OrderStatus.CANCELLED, reason, detail, now);
    }

    public void expire(Instant now) {
        finish(OrderStatus.EXPIRED, "DAY_ENDED", "La séance s'est terminée avant que l'ordre soit exécuté.", now);
    }

    /** Nouvelle quantité ou nouveaux cours d'un ordre encore actif (TRD-01). */
    public void modify(BigDecimal newQuantity, BigDecimal newLimitPrice, BigDecimal newStopPrice, Instant now) {
        requireActive();
        if (newQuantity.compareTo(filledQuantity) <= 0) {
            throw new IllegalArgumentException("la quantité doit dépasser celle déjà exécutée");
        }
        quantity = newQuantity;
        if (limitPrice != null) {
            limitPrice = newLimitPrice;
        }
        if (stopPrice != null && !isStopTriggered) {
            stopPrice = newStopPrice;
        }
        updatedAt = now;
    }

    public boolean isActive() {
        return status.isActive();
    }

    public boolean hasExpiredAt(Instant now) {
        return expiresAt != null && !now.isBefore(expiresAt);
    }

    public BigDecimal remainingQuantity() {
        return quantity.subtract(filledQuantity);
    }

    public OrderTicket ticket() {
        return new OrderTicket(symbol, side, type, quantity, limitPrice, stopPrice, timeInForce);
    }

    private void finish(OrderStatus finalStatus, String reason, String detail, Instant now) {
        requireActive();
        status = finalStatus;
        statusReason = reason;
        statusDetail = detail;
        updatedAt = now;
    }

    private void requireActive() {
        if (!isActive()) {
            throw new IllegalStateException("ordre déjà terminé : " + status);
        }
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

    public UUID idempotencyKey() {
        return idempotencyKey;
    }

    public String symbol() {
        return symbol;
    }

    public OrderSide side() {
        return side;
    }

    public OrderType type() {
        return type;
    }

    public BigDecimal quantity() {
        return quantity;
    }

    public BigDecimal filledQuantity() {
        return filledQuantity;
    }

    public Optional<BigDecimal> averageFillPrice() {
        return Optional.ofNullable(averageFillPrice);
    }

    public Optional<BigDecimal> limitPrice() {
        return Optional.ofNullable(limitPrice);
    }

    public Optional<BigDecimal> stopPrice() {
        return Optional.ofNullable(stopPrice);
    }

    public boolean isStopTriggered() {
        return isStopTriggered;
    }

    public TimeInForce timeInForce() {
        return timeInForce;
    }

    public OrderStatus status() {
        return status;
    }

    public Optional<String> statusReason() {
        return Optional.ofNullable(statusReason);
    }

    public Optional<String> statusDetail() {
        return Optional.ofNullable(statusDetail);
    }

    /** Retient le feu de risque mesuré au passage de l'ordre (« GREEN », « ORANGE »). */
    public void recordRiskLight(String light) {
        riskLight = light;
    }

    public Optional<String> riskLight() {
        return Optional.ofNullable(riskLight);
    }

    /** Le mode du prix vu au passage de l'ordre (ADR-107 D2). */
    public void recordPriceMode(PriceMode mode) {
        priceMode = mode;
    }

    /** Le mode enregistré au passage ; vide avant l'ADR-107. */
    public Optional<PriceMode> priceMode() {
        return Optional.ofNullable(priceMode);
    }

    /**
     * Le seul mode de prix avec lequel l'ordre peut s'exécuter (ADR-107 D2) : celui de son passage,
     * ou le Réel différé pour un ordre plus ancien.
     */
    public PriceMode requiredPriceMode() {
        return priceMode == null ? PriceMode.BEFORE_RECORDING : priceMode;
    }

    public Optional<String> note() {
        return Optional.ofNullable(note);
    }

    /**
     * La raison de l'ordre, en une phrase (EXT-76) : espaces retirés, vide si rien n'est écrit,
     * {@value #MAX_NOTE_LENGTH} caractères au plus.
     */
    public void describe(String text) {
        String trimmed = text == null ? "" : text.strip();
        if (trimmed.length() > MAX_NOTE_LENGTH) {
            throw new IllegalArgumentException("Une raison tient en " + MAX_NOTE_LENGTH + " caractères au plus.");
        }
        note = trimmed.isEmpty() ? null : trimmed;
    }

    public OrderSource source() {
        return source;
    }

    public Optional<Instant> expiresAt() {
        return Optional.ofNullable(expiresAt);
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }

    public long version() {
        return version == null ? 0 : version;
    }
}
