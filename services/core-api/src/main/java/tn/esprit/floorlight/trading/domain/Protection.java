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
 * Protection d'une position (RSK-03) : stop-loss, take-profit et stop suiveur, déclenchés
 * automatiquement par un ordre de vente au marché de toute la position (docs/formules.md, F-TRD-12).
 * Une seule protection vivante par instrument et par portefeuille.
 */
@Entity
@Table(name = "protections")
public class Protection {

    private static final int PRICE_SCALE = 10;

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(name = "owner_id")
    private UUID ownerId;

    private String symbol;

    @Column(name = "stop_loss_price")
    private BigDecimal stopLossPrice;

    @Column(name = "take_profit_price")
    private BigDecimal takeProfitPrice;

    @Column(name = "trailing_percent")
    private BigDecimal trailingPercent;

    /** Plus haut cours vu depuis la pose du stop suiveur. */
    @Column(name = "trailing_peak")
    private BigDecimal trailingPeak;

    @Enumerated(EnumType.STRING)
    private ProtectionStatus status;

    /** Ordre d'achat qui ouvrira la position (protection posée avec l'ordre). */
    @Column(name = "opening_order_id")
    private UUID openingOrderId;

    @Enumerated(EnumType.STRING)
    @Column(name = "triggered_by")
    private OrderSource triggeredBy;

    @Column(name = "trigger_price")
    private BigDecimal triggerPrice;

    @Column(name = "closing_order_id")
    private UUID closingOrderId;

    @Column(name = "status_detail")
    private String statusDetail;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Le mode du prix à la pose (ADR-107 D2) : la protection n'est jugée qu'avec un prix de ce mode.
     * Vide pour une protection posée avant l'ADR-107 : elle attend alors un prix réel.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "price_mode")
    private PriceMode priceMode;

    @Version
    private Long version;

    /** Réservé à JPA. */
    protected Protection() {}

    /** Le mode du prix vu à la pose ou au dernier changement des seuils (ADR-107 D2). */
    public void recordPriceMode(PriceMode mode) {
        priceMode = mode;
    }

    /** Le mode enregistré ; vide avant l'ADR-107. */
    public Optional<PriceMode> priceMode() {
        return Optional.ofNullable(priceMode);
    }

    /** Le seul mode de prix qui juge la protection : celui de sa pose, ou le Réel différé avant l'ADR-107. */
    public PriceMode requiredPriceMode() {
        return priceMode == null ? PriceMode.BEFORE_RECORDING : priceMode;
    }

    /** Sur une position déjà ouverte : active tout de suite ; le plus haut part du dernier cours. */
    public static Protection onPosition(
            UUID id,
            UUID portfolioId,
            UUID ownerId,
            String symbol,
            ProtectionLevels levels,
            BigDecimal lastPrice,
            Instant now) {
        Protection protection = create(id, portfolioId, ownerId, symbol, levels, now);
        protection.status = ProtectionStatus.ACTIVE;
        protection.trailingPeak = levels.trailingPercent() == null ? null : lastPrice;
        return protection;
    }

    /** Avec un ordre d'achat : elle attend que l'ordre ouvre la position. */
    public static Protection withOrder(
            UUID id,
            UUID portfolioId,
            UUID ownerId,
            String symbol,
            ProtectionLevels levels,
            UUID openingOrderId,
            Instant now) {
        Protection protection = create(id, portfolioId, ownerId, symbol, levels, now);
        protection.status = ProtectionStatus.WAITING_FOR_POSITION;
        protection.openingOrderId = openingOrderId;
        return protection;
    }

    private static Protection create(
            UUID id, UUID portfolioId, UUID ownerId, String symbol, ProtectionLevels levels, Instant now) {
        Protection protection = new Protection();
        protection.id = id;
        protection.portfolioId = portfolioId;
        protection.ownerId = ownerId;
        protection.symbol = symbol;
        protection.stopLossPrice = levels.stopLossPrice();
        protection.takeProfitPrice = levels.takeProfitPrice();
        protection.trailingPercent = levels.trailingPercent();
        protection.createdAt = now;
        protection.updatedAt = now;
        return protection;
    }

    /** L'ordre d'achat a ouvert la position : la protection s'active à son prix d'exécution. */
    public void activate(BigDecimal fillPrice, Instant now) {
        if (status == ProtectionStatus.WAITING_FOR_POSITION) {
            status = ProtectionStatus.ACTIVE;
            trailingPeak = trailingPercent == null ? null : fillPrice;
            updatedAt = now;
        }
    }

    /** Nouveaux seuils ; le plus haut du stop suiveur repart du dernier cours. */
    public void change(ProtectionLevels levels, BigDecimal lastPrice, Instant now) {
        requireLive();
        stopLossPrice = levels.stopLossPrice();
        takeProfitPrice = levels.takeProfitPrice();
        trailingPercent = levels.trailingPercent();
        trailingPeak = trailingPercent == null ? null : lastPrice;
        updatedAt = now;
    }

    /**
     * Un nouveau cours : le plus haut du stop suiveur monte s'il le faut, puis les seuils sont
     * comparés. Les stops passent avant l'objectif.
     */
    public Optional<OrderSource> observe(BigDecimal price, Instant now) {
        if (status != ProtectionStatus.ACTIVE) {
            return Optional.empty();
        }
        if (trailingPercent != null && (trailingPeak == null || price.compareTo(trailingPeak) > 0)) {
            trailingPeak = price;
            updatedAt = now;
        }
        if (stopLossPrice != null && price.compareTo(stopLossPrice) <= 0) {
            return Optional.of(OrderSource.STOP_LOSS);
        }
        if (trailingStopPrice().filter(stop -> price.compareTo(stop) <= 0).isPresent()) {
            return Optional.of(OrderSource.TRAILING_STOP);
        }
        if (takeProfitPrice != null && price.compareTo(takeProfitPrice) >= 0) {
            return Optional.of(OrderSource.TAKE_PROFIT);
        }
        return Optional.empty();
    }

    /** Seuil du stop suiveur : plus haut × (1 − part). */
    public Optional<BigDecimal> trailingStopPrice() {
        if (trailingPercent == null || trailingPeak == null) {
            return Optional.empty();
        }
        return Optional.of(trailingPeak
                .multiply(BigDecimal.ONE.subtract(trailingPercent))
                .setScale(PRICE_SCALE, RoundingMode.HALF_EVEN));
    }

    /** L'ordre de vente est parti : la protection a fait son travail. */
    public void markTriggered(OrderSource by, BigDecimal price, UUID orderId, Instant now) {
        requireLive();
        status = ProtectionStatus.TRIGGERED;
        triggeredBy = by;
        triggerPrice = price;
        closingOrderId = orderId;
        statusDetail = null;
        updatedAt = now;
    }

    public void cancel(String detail, Instant now) {
        requireLive();
        status = ProtectionStatus.CANCELLED;
        statusDetail = detail;
        updatedAt = now;
    }

    private void requireLive() {
        if (!status.isLive()) {
            throw new IllegalStateException("protection terminée : " + status);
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

    public String symbol() {
        return symbol;
    }

    /**
     * Un stop-loss ou un stop suiveur a-t-il couvert ces instants ? Un take-profit seul ne limite
     * aucune perte. Une protection close s'arrête à sa dernière mise à jour.
     */
    public boolean guardedLossesBetween(Instant from, Instant to) {
        boolean limitsLosses = stopLossPrice != null || trailingPercent != null;
        boolean hasStarted = !createdAt.isAfter(to);
        boolean wasStillThere = status.isLive() || !updatedAt.isBefore(from);
        return limitsLosses && hasStarted && wasStillThere;
    }

    public ProtectionLevels levels() {
        return new ProtectionLevels(stopLossPrice, takeProfitPrice, trailingPercent);
    }

    public Optional<BigDecimal> trailingPeak() {
        return Optional.ofNullable(trailingPeak);
    }

    public ProtectionStatus status() {
        return status;
    }

    public Optional<UUID> openingOrderId() {
        return Optional.ofNullable(openingOrderId);
    }

    public Optional<OrderSource> triggeredBy() {
        return Optional.ofNullable(triggeredBy);
    }

    public Optional<BigDecimal> triggerPrice() {
        return Optional.ofNullable(triggerPrice);
    }

    public Optional<UUID> closingOrderId() {
        return Optional.ofNullable(closingOrderId);
    }

    public Optional<String> statusDetail() {
        return Optional.ofNullable(statusDetail);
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
