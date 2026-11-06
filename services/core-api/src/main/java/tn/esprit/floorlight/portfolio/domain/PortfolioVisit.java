package tn.esprit.floorlight.portfolio.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * La dernière visite du tableau de bord pour un portefeuille, et la précédente (UI-02, ADR-036).
 * Recharger la page n'est pas une nouvelle visite : l'écran dirait « rien n'a changé » à chaque fois.
 */
@Entity
@Table(name = "portfolio_visits")
public class PortfolioVisit {

    static final Duration SAME_VISIT = Duration.ofMinutes(30);

    @Id
    @Column(name = "portfolio_id")
    private UUID portfolioId;

    @Column(name = "visited_at")
    private Instant visitedAt;

    @Column(name = "total_value")
    private BigDecimal totalValue;

    @Column(name = "previous_visited_at")
    private Instant previousVisitedAt;

    @Column(name = "previous_total_value")
    private BigDecimal previousTotalValue;

    protected PortfolioVisit() {}

    public PortfolioVisit(UUID portfolioId, Instant now, BigDecimal totalValue) {
        this.portfolioId = portfolioId;
        this.visitedAt = now;
        this.totalValue = totalValue;
    }

    /** Une nouvelle visite remplace la précédente, sauf dans la demi-heure qui suit. */
    public void record(Instant now, BigDecimal value) {
        if (Duration.between(visitedAt, now).compareTo(SAME_VISIT) >= 0) {
            previousVisitedAt = visitedAt;
            previousTotalValue = totalValue;
            visitedAt = now;
            totalValue = value;
        }
    }

    public Optional<Instant> previousVisitedAt() {
        return Optional.ofNullable(previousVisitedAt);
    }

    public Optional<BigDecimal> previousTotalValue() {
        return Optional.ofNullable(previousTotalValue);
    }
}
