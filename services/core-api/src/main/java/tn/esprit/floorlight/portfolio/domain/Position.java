package tn.esprit.floorlight.portfolio.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Position sur un instrument (UI-04, TRD-03) : de l'ouverture au retour à zéro. Une nouvelle
 * position s'ouvre ensuite si l'on rachète.
 *
 * <p>Quantité <strong>signée</strong> (ADR-012 D1) : positive pour une position acheteuse, négative
 * pour une position vendeuse. La vente à découvert est fermée en Phase 4 par l'application, pas par
 * ce calcul, prêt pour les deux sens (docs/formules.md, F-TRD-08 et F-TRD-09) :
 *
 * <ul>
 *   <li>prix moyen : moyenne des prix d'entrée pondérée par les quantités, sans les frais ;
 *   <li>base de coût : ce qu'a coûté la quantité encore ouverte, frais compris, en devise de
 *       référence (négative pour une position vendeuse : ce qu'elle a rapporté) ;
 *   <li>P&L réalisé : à chaque réduction, liquidités reçues (ou payées) − part de la base de coût.
 * </ul>
 */
@Entity
@Table(name = "positions")
public class Position {

    /** Décimales d'un prix moyen : celles des prix des instruments (NUMERIC(24, 10)). */
    public static final int PRICE_SCALE = 10;

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    private String symbol;

    @Column(name = "asset_class")
    private String assetClass;

    /** Devise de cotation de l'instrument : celle des prix. */
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(name = "reference_currency")
    private ReferenceCurrency referenceCurrency;

    private BigDecimal quantity;

    @Column(name = "average_price")
    private BigDecimal averagePrice;

    @Column(name = "cost_basis")
    private BigDecimal costBasis;

    @Column(name = "realized_pnl")
    private BigDecimal realizedPnl;

    @Column(name = "closed_quantity")
    private BigDecimal closedQuantity;

    @Column(name = "average_exit_price")
    private BigDecimal averageExitPrice;

    @Column(name = "opened_at")
    private Instant openedAt;

    @Column(name = "closed_at")
    private Instant closedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "close_reason")
    private CloseReason closeReason;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /** Réservé à JPA. */
    protected Position() {}

    /** Ouvre une position avec sa première exécution. */
    public static Position open(
            UUID id,
            UUID portfolioId,
            String symbol,
            String assetClass,
            String currency,
            ReferenceCurrency referenceCurrency,
            Trade trade) {
        Position position = new Position();
        position.id = id;
        position.portfolioId = portfolioId;
        position.symbol = symbol;
        position.assetClass = assetClass;
        position.currency = currency;
        position.referenceCurrency = referenceCurrency;
        position.quantity = trade.signedQuantity();
        position.averagePrice = trade.price().setScale(PRICE_SCALE, RoundingMode.HALF_EVEN);
        position.costBasis = referenceCurrency.round(trade.cashFlow().negate());
        position.realizedPnl = referenceCurrency.round(BigDecimal.ZERO);
        position.closedQuantity = BigDecimal.ZERO;
        position.openedAt = trade.at();
        position.updatedAt = trade.at();
        return position;
    }

    /** Applique une exécution : la position grandit, diminue, se ferme ou se retourne. */
    public PositionChange apply(Trade trade) {
        if (isClosed()) {
            throw new IllegalStateException("position fermée : " + symbol);
        }
        updatedAt = trade.at();
        BigDecimal tradeQuantity = trade.signedQuantity();
        if (tradeQuantity.signum() == quantity.signum()) {
            grow(trade);
            return new PositionChange(referenceCurrency.round(BigDecimal.ZERO), Optional.empty());
        }
        BigDecimal held = quantity.abs();
        BigDecimal traded = tradeQuantity.abs();
        BigDecimal closing = traded.min(held);
        // Part de l'exécution qui ferme la position (1 sauf retournement)
        BigDecimal closingCashFlow = referenceCurrency.round(
                trade.cashFlow().multiply(closing).divide(traded, PRICE_SCALE, RoundingMode.HALF_EVEN));
        BigDecimal releasedBasis = closing.compareTo(held) == 0
                ? costBasis
                : referenceCurrency.round(
                        costBasis.multiply(closing).divide(held, PRICE_SCALE, RoundingMode.HALF_EVEN));
        BigDecimal realized = closingCashFlow.add(releasedBasis.negate());
        averageExitPrice = weightedAverage(closedQuantity, averageExitPrice, closing, trade.price());
        closedQuantity = closedQuantity.add(closing);
        quantity = quantity.add(closing.multiply(BigDecimal.valueOf(tradeQuantity.signum())));
        costBasis = costBasis.subtract(releasedBasis);
        realizedPnl = realizedPnl.add(realized);
        if (quantity.signum() == 0) {
            closedAt = trade.at();
            closeReason = CloseReason.TRADED;
        }
        return new PositionChange(realized, remainderOf(trade, closing, traded, closingCashFlow));
    }

    /** Réinitialisation du portefeuille : la position est retirée sans être vendue (ADR-012 D7). */
    public void closeForReset(Instant at) {
        closedAt = at;
        closeReason = CloseReason.RESET;
        updatedAt = at;
    }

    public boolean isClosed() {
        return closedAt != null;
    }

    private void grow(Trade trade) {
        averagePrice = weightedAverage(
                quantity.abs(), averagePrice, trade.signedQuantity().abs(), trade.price());
        quantity = quantity.add(trade.signedQuantity());
        costBasis = costBasis.add(referenceCurrency.round(trade.cashFlow().negate()));
    }

    /** Partie d'un retournement qui ouvre une position de sens contraire, avec sa part des montants. */
    private Optional<Trade> remainderOf(
            Trade trade, BigDecimal closing, BigDecimal traded, BigDecimal closingCashFlow) {
        BigDecimal remaining = traded.subtract(closing);
        if (remaining.signum() == 0) {
            return Optional.empty();
        }
        BigDecimal settlementShare = referenceCurrency.round(
                trade.settlement().multiply(remaining).divide(traded, PRICE_SCALE, RoundingMode.HALF_EVEN));
        BigDecimal feeShare = referenceCurrency.round(
                trade.fee().multiply(remaining).divide(traded, PRICE_SCALE, RoundingMode.HALF_EVEN));
        BigDecimal signedRemaining =
                remaining.multiply(BigDecimal.valueOf(trade.signedQuantity().signum()));
        return Optional.of(new Trade(signedRemaining, trade.price(), settlementShare, feeShare, trade.at()));
    }

    private static BigDecimal weightedAverage(
            BigDecimal firstQuantity, BigDecimal firstPrice, BigDecimal secondQuantity, BigDecimal secondPrice) {
        if (firstPrice == null || firstQuantity.signum() == 0) {
            return secondPrice.setScale(PRICE_SCALE, RoundingMode.HALF_EVEN);
        }
        return firstQuantity
                .multiply(firstPrice)
                .add(secondQuantity.multiply(secondPrice))
                .divide(firstQuantity.add(secondQuantity), PRICE_SCALE, RoundingMode.HALF_EVEN);
    }

    public UUID id() {
        return id;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public String symbol() {
        return symbol;
    }

    public String assetClass() {
        return assetClass;
    }

    public String currency() {
        return currency;
    }

    public ReferenceCurrency referenceCurrency() {
        return referenceCurrency;
    }

    public BigDecimal quantity() {
        return quantity.stripTrailingZeros();
    }

    public BigDecimal averagePrice() {
        return averagePrice.stripTrailingZeros();
    }

    public BigDecimal costBasis() {
        return referenceCurrency.round(costBasis);
    }

    public BigDecimal realizedPnl() {
        return referenceCurrency.round(realizedPnl);
    }

    public BigDecimal closedQuantity() {
        return closedQuantity;
    }

    public Optional<BigDecimal> averageExitPrice() {
        return Optional.ofNullable(averageExitPrice).map(BigDecimal::stripTrailingZeros);
    }

    public Instant openedAt() {
        return openedAt;
    }

    public Optional<Instant> closedAt() {
        return Optional.ofNullable(closedAt);
    }

    public Optional<CloseReason> closeReason() {
        return Optional.ofNullable(closeReason);
    }
}
