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
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Portefeuille virtuel (TRD-04) : un nom, une devise de référence, un capital initial et des
 * liquidités tenues dans cette devise. Les liquidités ne descendent jamais sous zéro : ni découvert
 * ni effet de levier en Phase 4 (ADR-012 D1).
 */
@Entity
@Table(name = "portfolios")
public class Portfolio {

    @Id
    private UUID id;

    @Column(name = "owner_id")
    private UUID ownerId;

    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "reference_currency")
    private ReferenceCurrency referenceCurrency;

    @Column(name = "initial_capital")
    private BigDecimal initialCapital;

    private BigDecimal cash;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "reset_at")
    private Instant resetAt;

    /** Réservé à JPA. */
    protected Portfolio() {}

    public static Portfolio open(
            UUID id, UUID ownerId, String name, ReferenceCurrency currency, BigDecimal initialCapital, Instant now) {
        BigDecimal capital = currency.round(initialCapital);
        if (capital.compareTo(PortfolioRules.MIN_INITIAL_CAPITAL) < 0
                || capital.compareTo(PortfolioRules.MAX_INITIAL_CAPITAL) > 0) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "INITIAL_CAPITAL_OUT_OF_RANGE",
                    "Le capital initial va de 100 à 1 000 000 000 " + currency + ".");
        }
        Portfolio portfolio = new Portfolio();
        portfolio.id = id;
        portfolio.ownerId = ownerId;
        portfolio.name = validName(name);
        portfolio.referenceCurrency = currency;
        portfolio.initialCapital = capital;
        portfolio.cash = capital;
        portfolio.createdAt = now;
        return portfolio;
    }

    public void rename(String newName) {
        name = validName(newName);
    }

    /** Liquidités en plus (vente) ; le montant est positif. */
    public BigDecimal credit(BigDecimal amount) {
        requirePositive(amount);
        cash = referenceCurrency.round(cash.add(amount));
        return cash;
    }

    /** Liquidités en moins (achat, frais) ; refusé s'il n'y en a pas assez. */
    public BigDecimal debit(BigDecimal amount) {
        requirePositive(amount);
        BigDecimal remaining = referenceCurrency.round(cash.subtract(amount));
        if (remaining.signum() < 0) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "INSUFFICIENT_CASH",
                    "Liquidités insuffisantes : il faut " + referenceCurrency.round(amount) + " " + referenceCurrency
                            + ", le portefeuille en a " + cash() + ".");
        }
        cash = remaining;
        return cash;
    }

    /** Retour au capital initial ; positions et ordres sont traités par l'application. */
    public void reset(Instant now) {
        cash = initialCapital;
        resetAt = now;
    }

    public boolean isOwnedBy(UUID userId) {
        return ownerId.equals(userId);
    }

    private static void requirePositive(BigDecimal amount) {
        if (amount.signum() <= 0) {
            throw new IllegalArgumentException("montant positif attendu : " + amount);
        }
    }

    private static String validName(String name) {
        String trimmed = name == null ? "" : name.strip();
        if (trimmed.isEmpty() || trimmed.length() > PortfolioRules.MAX_NAME_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "PORTFOLIO_NAME_INVALID", "Le nom compte de 1 à 60 caractères.");
        }
        return trimmed;
    }

    public UUID id() {
        return id;
    }

    public UUID ownerId() {
        return ownerId;
    }

    public String name() {
        return name;
    }

    public ReferenceCurrency referenceCurrency() {
        return referenceCurrency;
    }

    /** Montants relus de la base à 8 décimales : rendus aux décimales de la devise. */
    public BigDecimal initialCapital() {
        return referenceCurrency.round(initialCapital);
    }

    public BigDecimal cash() {
        return referenceCurrency.round(cash);
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Optional<Instant> resetAt() {
        return Optional.ofNullable(resetAt);
    }
}
