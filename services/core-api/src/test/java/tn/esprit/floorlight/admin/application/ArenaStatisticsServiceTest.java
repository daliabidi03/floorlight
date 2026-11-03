package tn.esprit.floorlight.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.admin.domain.ArenaReadings;
import tn.esprit.floorlight.admin.domain.ArenaReadings.CompetitionRow;
import tn.esprit.floorlight.admin.domain.ArenaReadings.CompletionCount;
import tn.esprit.floorlight.admin.domain.ArenaStatistics;
import tn.esprit.floorlight.admin.domain.ChallengeAdoption;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.CompetitionActivity;
import tn.esprit.floorlight.challenges.ChallengeCatalogue;
import tn.esprit.floorlight.challenges.ChallengeCatalogue.CatalogueChallenge;

/** Statistiques de l'Arène (ADR-026 D8) : ordre des concours et défis du catalogue, sans base. */
class ArenaStatisticsServiceTest {

    private static final Instant NOW = Instant.parse("2026-11-03T12:00:00Z");

    private static CompetitionRow row(String title, Duration fromNowToStart, boolean isArchived) {
        Instant startsAt = NOW.plus(fromNowToStart);
        return new CompetitionRow(
                UUID.randomUUID(),
                title,
                startsAt,
                startsAt.plus(Duration.ofDays(2)),
                isArchived ? NOW.minus(Duration.ofHours(1)) : null,
                0,
                0,
                null,
                null);
    }

    @Test
    void competitionsComeRunningUpcomingFinishedArchivedAndEveryChallengeIsListed() {
        // Lecture : les plus récents d'abord, tous états mêlés
        List<CompetitionRow> rows = List.of(
                row("À venir", Duration.ofDays(1), false),
                row("Archivé", Duration.ofHours(-1), true),
                row("En cours", Duration.ofHours(-1), false),
                row("Terminé", Duration.ofDays(-5), false));
        ArenaReadings readings = (from, now, isDemo) ->
                new ArenaReadings.Snapshot(rows, 3, Map.of("FIRST_TRADE", new CompletionCount(4, 2)));
        ChallengeCatalogue catalogue = () -> List.of(
                new CatalogueChallenge("FIRST_TRADE", "Premier ordre", "Premier pas"),
                new CatalogueChallenge("PODIUM", "Sur le podium", "Médaillé"));
        ArenaStatisticsService service =
                new ArenaStatisticsService(readings, catalogue, Clock.fixed(NOW, ZoneOffset.UTC));

        ArenaStatistics statistics = service.statistics(30, ClientPopulation.ALL);

        assertThat(statistics.competitions())
                .extracting(CompetitionActivity::title)
                .containsExactly("En cours", "À venir", "Terminé", "Archivé");
        // Un défi que personne n'a réussi reste dans la liste, à zéro
        assertThat(statistics.challenges())
                .extracting(ChallengeAdoption::code, ChallengeAdoption::accounts, ChallengeAdoption::achievedInPeriod)
                .containsExactly(tuple("FIRST_TRADE", 4L, 2L), tuple("PODIUM", 0L, 0L));
        assertThat(statistics.badgesAwarded()).isEqualTo(2);
        assertThat(statistics.entries()).isEqualTo(3);
    }
}
