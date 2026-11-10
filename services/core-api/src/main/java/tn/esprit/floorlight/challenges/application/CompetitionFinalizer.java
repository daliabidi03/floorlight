package tn.esprit.floorlight.challenges.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.CompetitionFinished;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionEntries;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.CompetitionSnapshots;
import tn.esprit.floorlight.challenges.domain.Competitions;
import tn.esprit.floorlight.challenges.domain.Leaderboard;
import tn.esprit.floorlight.challenges.domain.Standing;
import tn.esprit.floorlight.portfolio.CompetitionPortfolios;

/**
 * Classement final (ADR-026 D2) : dans la minute qui suit la fin d'un concours, la valeur de chaque
 * portefeuille est relevée, le classement calculé et figé ; le concours est clos.
 */
@Component
public class CompetitionFinalizer {

    private static final Logger LOGGER = LoggerFactory.getLogger(CompetitionFinalizer.class);

    private final Competitions competitions;
    private final CompetitionEntries entries;
    private final CompetitionSnapshots snapshots;
    private final CompetitionPortfolios portfolios;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    CompetitionFinalizer(
            Competitions competitions,
            CompetitionEntries entries,
            CompetitionSnapshots snapshots,
            CompetitionPortfolios portfolios,
            ApplicationEventPublisher events,
            Clock clock) {
        this.competitions = competitions;
        this.entries = entries;
        this.snapshots = snapshots;
        this.portfolios = portfolios;
        this.events = events;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${floorlight.arena.finalize-delay:PT1M}")
    @Transactional
    public void finalizeEndedCompetitions() {
        Instant now = clock.instant();
        for (Competition competition : competitions.findEndedNotFinalized(now)) {
            finalize(competition, now);
        }
    }

    private void finalize(Competition competition, Instant now) {
        List<CompetitionEntry> registered = entries.findByCompetition(competition.id());
        List<UUID> portfolioIds =
                registered.stream().map(CompetitionEntry::portfolioId).toList();
        Map<UUID, BigDecimal> finalValues = portfolios.totalValues(portfolioIds);
        finalValues.forEach((portfolioId, value) -> snapshots.add(portfolioId, now, value));
        Map<UUID, List<BigDecimal>> history = snapshots.valuesOf(portfolioIds, now);
        BigDecimal capital = competition.draft().initialCapital();
        List<Leaderboard.Participant> participants = new ArrayList<>();
        for (CompetitionEntry entry : registered) {
            participants.add(new Leaderboard.Participant(
                    entry.userId(),
                    entry.joinedAt(),
                    Standing.of(capital, history.getOrDefault(entry.portfolioId(), List.of()))));
        }
        List<Leaderboard.Ranked> ranking = Leaderboard.rank(participants);
        List<CompetitionFinished.Result> results = new ArrayList<>();
        for (Leaderboard.Ranked ranked : ranking) {
            UUID userId = ranked.participant().userId();
            UUID portfolioId = registered.stream()
                    .filter(entry -> entry.userId().equals(userId))
                    .findFirst()
                    .orElseThrow()
                    .portfolioId();
            entries.saveFinal(
                    competition.id(),
                    userId,
                    new CompetitionEntry.FinalStanding(
                            ranked.rank(),
                            ranked.participant().standing(),
                            finalValues.getOrDefault(portfolioId, capital)));
            results.add(new CompetitionFinished.Result(userId, ranked.rank(), ranking.size()));
        }
        // Chaque inscrit apprend son rang (EXT-53), après la validation du classement
        events.publishEvent(
                new CompetitionFinished(competition.id(), competition.draft().title(), results));
        competitions.markFinalized(competition.id(), now);
        LOGGER.info("classement final du concours {} figé ({} inscrits)", competition.id(), registered.size());
    }
}
