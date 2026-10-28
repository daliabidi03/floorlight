package tn.esprit.floorlight.portfolio.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Immutable;

/**
 * Une ligne du journal des mouvements de liquidités, en ajout seul (SEC-04, ADR-012 D7) : la base
 * refuse toute modification. Montant en devise de référence, positif pour une entrée.
 */
@Entity
@Immutable
@Table(name = "portfolio_transactions")
public class PortfolioTransaction {

    @Id
    private UUID id;

    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(insertable = false, updatable = false)
    private Long sequence;

    @Enumerated(EnumType.STRING)
    private TransactionKind kind;

    /** Devise de référence du portefeuille : celle de « amount » et « cash_after ». */
    @Enumerated(EnumType.STRING)
    private ReferenceCurrency currency;

    private BigDecimal amount;

    @Column(name = "cash_after")
    private BigDecimal cashAfter;

    private String symbol;

    private BigDecimal quantity;

    private BigDecimal price;

    @Column(name = "price_currency")
    private String priceCurrency;

    private String description;

    @Column(name = "occurred_at")
    private Instant occurredAt;

    /** Réservé à JPA. */
    protected PortfolioTransaction() {}

    /** Capital déposé à l'ouverture. */
    public static PortfolioTransaction initialCapital(UUID id, Portfolio portfolio, Instant now) {
        return cashOnly(
                id,
                portfolio,
                TransactionKind.INITIAL_CAPITAL,
                portfolio.initialCapital(),
                "Capital initial déposé",
                now);
    }

    /** Réinitialisation : les liquidités reviennent au capital initial. */
    public static PortfolioTransaction reset(UUID id, Portfolio portfolio, BigDecimal cashBefore, Instant now) {
        return cashOnly(
                id,
                portfolio,
                TransactionKind.RESET,
                portfolio.cash().subtract(cashBefore),
                "Portefeuille réinitialisé : liquidités remises au capital initial",
                now);
    }

    private static PortfolioTransaction cashOnly(
            UUID id, Portfolio portfolio, TransactionKind kind, BigDecimal amount, String description, Instant now) {
        PortfolioTransaction transaction = new PortfolioTransaction();
        transaction.id = id;
        transaction.portfolioId = portfolio.id();
        transaction.kind = kind;
        transaction.currency = portfolio.referenceCurrency();
        transaction.amount = transaction.currency.round(amount);
        transaction.cashAfter = portfolio.cash();
        transaction.description = description;
        transaction.occurredAt = now;
        return transaction;
    }

    public UUID id() {
        return id;
    }

    public UUID portfolioId() {
        return portfolioId;
    }

    public TransactionKind kind() {
        return kind;
    }

    public ReferenceCurrency currency() {
        return currency;
    }

    public BigDecimal amount() {
        return currency.round(amount);
    }

    public BigDecimal cashAfter() {
        return currency.round(cashAfter);
    }

    public String symbol() {
        return symbol;
    }

    public BigDecimal quantity() {
        return quantity;
    }

    public BigDecimal price() {
        return price;
    }

    public String priceCurrency() {
        return priceCurrency;
    }

    public String description() {
        return description;
    }

    public Instant occurredAt() {
        return occurredAt;
    }
}
