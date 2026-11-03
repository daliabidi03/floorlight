package tn.esprit.floorlight.challenges.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionEntries;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.CompetitionSnapshots;
import tn.esprit.floorlight.challenges.domain.Competitions;
import tn.esprit.floorlight.portfolio.CompetitionPortfolios;

/**
 * Relevé horaire de la valeur des portefeuilles des concours en cours (ADR-026 D2) : le drawdown
 * du classement se lit sur ces relevés.
 */
@Component
public class CompetitionSnapshotJob {

    private final Competitions competitions;
    private final CompetitionEntries entries;
    private final CompetitionSnapshots snapshots;
    private final CompetitionPortfolios portfolios;
    private final Clock clock;

    CompetitionSnapshotJob(
            Competitions competitions,
            CompetitionEntries entries,
            CompetitionSnapshots snapshots,
            CompetitionPortfolios portfolios,
            Clock clock) {
        this.competitions = competitions;
        this.entries = entries;
        this.snapshots = snapshots;
        this.portfolios = portfolios;
        this.clock = clock;
    }

    /** Toutes les heures pleines (UTC). */
    @Scheduled(cron = "${floorlight.arena.snapshot-cron:0 0 * * * *}", zone = "UTC")
    @Transactional
    public void snapshotRunningCompetitions() {
        Instant now = clock.instant();
        for (Competition competition : competitions.findRunning(now)) {
            List<UUID> portfolioIds = entries.findByCompetition(competition.id()).stream()
                    .map(CompetitionEntry::portfolioId)
                    .toList();
            Map<UUID, BigDecimal> values = portfolios.totalValues(portfolioIds);
            values.forEach((portfolioId, value) -> snapshots.add(portfolioId, now, value));
        }
    }
}
