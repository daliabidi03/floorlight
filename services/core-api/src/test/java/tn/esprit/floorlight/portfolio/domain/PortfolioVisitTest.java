package tn.esprit.floorlight.portfolio.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** La visite précédente est le point de comparaison du tableau de bord (UI-02). */
class PortfolioVisitTest {

    private static final Instant MONDAY = Instant.parse("2026-11-02T09:00:00Z");
    private static final BigDecimal THOUSAND = new BigDecimal("1000");

    @Test
    void aFirstVisitHasNothingToCompareWith() {
        PortfolioVisit visit = new PortfolioVisit(UUID.randomUUID(), MONDAY, THOUSAND);

        assertThat(visit.previousVisitedAt()).isEmpty();
        assertThat(visit.previousTotalValue()).isEmpty();
    }

    @Test
    void aReloadInTheSameHalfHourIsTheSameVisit() {
        PortfolioVisit visit = new PortfolioVisit(UUID.randomUUID(), MONDAY, THOUSAND);

        visit.record(MONDAY.plus(Duration.ofMinutes(29)), new BigDecimal("1100"));

        assertThat(visit.previousVisitedAt()).isEmpty();
    }

    @Test
    void aLaterVisitBecomesThePointOfComparison() {
        PortfolioVisit visit = new PortfolioVisit(UUID.randomUUID(), MONDAY, THOUSAND);

        visit.record(MONDAY.plus(PortfolioVisit.SAME_VISIT), new BigDecimal("1100"));

        assertThat(visit.previousVisitedAt()).contains(MONDAY);
        assertThat(visit.previousTotalValue()).contains(THOUSAND);
    }
}
