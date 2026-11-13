package tn.esprit.floorlight.portfolio.domain;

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

    @Column(name = "execution_id")
    private UUID executionId;

    /** Montant dans la devise de cotation de l'instrument, avant conversion. */
    @Column(name = "instrument_amount")
    private BigDecimal instrumentAmount;

    @Column(name = "exchange_rate")
    private BigDecimal exchangeRate;

    @Column(name = "exchange_pairs")
    private String exchangePairs;

    @Column(name = "exchange_rate_source")
    private String exchangeRateSource;

    @Column(name = "exchange_rate_at")
    private Instant exchangeRateAt;

    /** Résultat réalisé d'une vente (F-TRD-09) ; vide sinon, et pour les ventes d'avant V83. */
    @Column(name = "realized_pnl")
    private BigDecimal realizedPnl;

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

    /**
     * Mouvement d'une exécution : achat (montant négatif), vente (positif) ou frais (négatif), avec
     * l'instrument, le montant avant conversion et la conversion tracée.
     */
    public static PortfolioTransaction ofExecution(
            UUID id,
            Portfolio portfolio,
            TransactionKind kind,
            BigDecimal amount,
            ExecutionLine line,
            String description,
            BigDecimal realizedPnl) {
        PortfolioTransaction transaction = cashOnly(id, portfolio, kind, amount, description, line.executedAt());
        transaction.realizedPnl = realizedPnl;
        transaction.executionId = line.executionId();
        transaction.symbol = line.symbol();
        transaction.quantity = line.quantity();
        transaction.price = line.price();
        transaction.priceCurrency = line.priceCurrency();
        transaction.instrumentAmount = line.instrumentAmount();
        transaction.exchangeRate = line.conversion().rate();
        transaction.exchangePairs = line.conversion().pairs();
        transaction.exchangeRateSource = line.conversion().source();
        transaction.exchangeRateAt = line.conversion().quotedAt();
        return transaction;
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

    public UUID executionId() {
        return executionId;
    }

    public BigDecimal instrumentAmount() {
        return instrumentAmount;
    }

    public BigDecimal exchangeRate() {
        return exchangeRate;
    }

    public String exchangePairs() {
        return exchangePairs;
    }

    public String exchangeRateSource() {
        return exchangeRateSource;
    }

    public Instant exchangeRateAt() {
        return exchangeRateAt;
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

    /** Résultat réalisé, pour une vente inscrite depuis V83 ; vide sinon. */
    public Optional<BigDecimal> realizedPnl() {
        return Optional.ofNullable(realizedPnl);
    }

    public Instant occurredAt() {
        return occurredAt;
    }
}
