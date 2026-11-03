package tn.esprit.floorlight.admin.application;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.admin.domain.ArenaCompetitionStatus;
import tn.esprit.floorlight.admin.domain.ArenaReadings;
import tn.esprit.floorlight.admin.domain.ArenaReadings.CompletionCount;
import tn.esprit.floorlight.admin.domain.ArenaReadings.Snapshot;
import tn.esprit.floorlight.admin.domain.ArenaStatistics;
import tn.esprit.floorlight.admin.domain.ChallengeAdoption;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.CompetitionActivity;
import tn.esprit.floorlight.challenges.ChallengeCatalogue;

/**
 * Statistiques de l'Arène (ADM-11, ADR-026 D8) sur une période de jours UTC, jour en cours
 * compris, comme la vue d'ensemble : concours, inscriptions, défis réussis.
 */
@Service
public class ArenaStatisticsService {

    private static final CompletionCount NO_COMPLETION = new CompletionCount(0, 0);

    private final ArenaReadings readings;
    private final ChallengeCatalogue catalogue;
    private final Clock clock;

    ArenaStatisticsService(ArenaReadings readings, ChallengeCatalogue catalogue, Clock clock) {
        this.readings = readings;
        this.catalogue = catalogue;
        this.clock = clock;
    }

    public ArenaStatistics statistics(int days, ClientPopulation population) {
        int period = Math.clamp(days, 1, PlatformStatisticsService.MAX_DAYS);
        Instant now = clock.instant();
        LocalDate lastDay = LocalDate.ofInstant(now, ZoneOffset.UTC);
        LocalDate firstDay = lastDay.minusDays(period - 1L);
        Snapshot snapshot =
                readings.read(firstDay.atStartOfDay(ZoneOffset.UTC).toInstant(), now, population.demoFilter());
        List<CompetitionActivity> competitions = snapshot.competitions().stream()
                .map(row -> new CompetitionActivity(
                        row.id(),
                        row.title(),
                        ArenaCompetitionStatus.of(row.startsAt(), row.endsAt(), row.archivedAt(), now),
                        row.startsAt(),
                        row.endsAt(),
                        row.participants(),
                        row.tradingParticipants(),
                        row.bestScore(),
                        row.medianScore()))
                // Tri stable : dans chaque état, l'ordre de la lecture (les plus récents d'abord)
                .sorted(Comparator.comparing(CompetitionActivity::status))
                .toList();
        // Chaque défi du catalogue, même sans réussite : l'administrateur voit aussi ceux que personne ne tente
        List<ChallengeAdoption> challenges = catalogue.challenges().stream()
                .map(challenge -> {
                    CompletionCount count = snapshot.completions().getOrDefault(challenge.code(), NO_COMPLETION);
                    return new ChallengeAdoption(
                            challenge.code(),
                            challenge.title(),
                            challenge.badgeName(),
                            count.accounts(),
                            count.achievedInPeriod());
                })
                .toList();
        return new ArenaStatistics(firstDay, lastDay, competitions, snapshot.entries(), challenges);
    }
}
