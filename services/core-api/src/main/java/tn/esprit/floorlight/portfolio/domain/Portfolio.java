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
import org.hibernate.annotations.SQLRestriction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Portefeuille virtuel (TRD-04) : un nom, une devise de référence, un capital initial et des
 * liquidités tenues dans cette devise. Les liquidités ne descendent jamais sous zéro : ni découvert
 * ni effet de levier en Phase 4 (ADR-012 D1).
 *
 * <p>Un portefeuille d'exemple retiré (ADR-107 D4) reste en base pour l'audit, mais aucune lecture de
 * l'application ne le voit plus : ni son titulaire, ni les statistiques, ni le trading.
 */
@Entity
@Table(name = "portfolios")
@SQLRestriction("retired_at IS NULL")
public class Portfolio {

    /** La raison d'un retrait tient en une phrase (contrainte de la base). */
    public static final int MAX_RETIREMENT_REASON_LENGTH = 300;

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

    @Enumerated(EnumType.STRING)
    private PortfolioKind kind;

    @Column(name = "trading_opens_at")
    private Instant tradingOpensAt;

    @Column(name = "trading_closes_at")
    private Instant tradingClosesAt;

    /** Retiré (ADR-107 D4) : vide pour tout portefeuille visible. */
    @Column(name = "retired_at")
    private Instant retiredAt;

    @Column(name = "retirement_reason")
    private String retirementReason;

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
        portfolio.kind = PortfolioKind.PERSONAL;
        return portfolio;
    }

    /**
     * Portefeuille dédié à un concours (ADR-026 D1) : le capital et la devise du concours, tradé
     * seulement de {@code opensAt} à {@code closesAt}.
     */
    public static Portfolio openForCompetition(
            UUID id,
            UUID ownerId,
            String name,
            ReferenceCurrency currency,
            BigDecimal initialCapital,
            Instant now,
            Instant opensAt,
            Instant closesAt) {
        if (!opensAt.isBefore(closesAt)) {
            throw new IllegalArgumentException("fenêtre de trading vide : " + opensAt + " → " + closesAt);
        }
        Portfolio portfolio = open(id, ownerId, name, currency, initialCapital, now);
        portfolio.kind = PortfolioKind.COMPETITION;
        portfolio.tradingOpensAt = opensAt;
        portfolio.tradingClosesAt = closesAt;
        return portfolio;
    }

    /** Portefeuille d'exemple (EXT-28, ADR-045) : 100 000 USD, tradé comme un portefeuille personnel. */
    public static Portfolio openExample(UUID id, UUID ownerId, Instant now) {
        Portfolio portfolio = open(
                id, ownerId, PortfolioRules.EXAMPLE_NAME, ReferenceCurrency.USD, PortfolioRules.EXAMPLE_CAPITAL, now);
        portfolio.kind = PortfolioKind.EXAMPLE;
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
        if (kind == PortfolioKind.COMPETITION) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "COMPETITION_PORTFOLIO_RESET",
                    "Un portefeuille de concours ne se réinitialise pas : le classement en dépend.");
        }
        cash = initialCapital;
        resetAt = now;
    }

    /**
     * Retire un portefeuille d'exemple dont les chiffres ne sont pas sûrs (ADR-107 D4) : il reste en
     * base, invisible, et le compte reçoit un nouvel exemple. Un portefeuille personnel ou de concours
     * appartient à son titulaire : il ne se retire jamais.
     */
    public void retire(String reason, Instant now) {
        if (kind != PortfolioKind.EXAMPLE) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "ONLY_EXAMPLE_PORTFOLIO_RETIRED",
                    "Seul un portefeuille d'exemple se retire : les autres appartiennent à leur titulaire.");
        }
        if (reason == null || reason.isBlank() || reason.length() > MAX_RETIREMENT_REASON_LENGTH) {
            throw new IllegalArgumentException("raison du retrait vide ou trop longue");
        }
        retiredAt = now;
        retirementReason = reason.strip();
    }

    public Optional<Instant> retiredAt() {
        return Optional.ofNullable(retiredAt);
    }

    /** Un ordre peut-il s'exécuter à cet instant ? Toujours, sauf hors de la fenêtre d'un concours. */
    public boolean isTradingOpenAt(Instant moment) {
        return kind != PortfolioKind.COMPETITION
                || (!moment.isBefore(tradingOpensAt) && moment.isBefore(tradingClosesAt));
    }

    public PortfolioKind kind() {
        return kind;
    }

    public Optional<Instant> tradingOpensAt() {
        return Optional.ofNullable(tradingOpensAt);
    }

    public Optional<Instant> tradingClosesAt() {
        return Optional.ofNullable(tradingClosesAt);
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
