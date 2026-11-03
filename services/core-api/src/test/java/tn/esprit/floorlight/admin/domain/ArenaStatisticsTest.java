package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Statistiques de l'Arène (ADM-11, ADR-026 D8) : états des concours et totaux, vérifiés à la main. */
class ArenaStatisticsTest {

    private static final Instant START = Instant.parse("2026-11-10T08:00:00Z");
    private static final Instant END = Instant.parse("2026-11-24T17:00:00Z");

    @Test
    void aCompetitionIsSeenAsTheLearnersSeeItUnlessArchived() {
        assertThat(ArenaCompetitionStatus.of(START, END, null, START.minusSeconds(1)))
                .isEqualTo(ArenaCompetitionStatus.UPCOMING);
        // Le début compris, la fin exclue (Competition.statusAt)
        assertThat(ArenaCompetitionStatus.of(START, END, null, START)).isEqualTo(ArenaCompetitionStatus.RUNNING);
        assertThat(ArenaCompetitionStatus.of(START, END, null, END)).isEqualTo(ArenaCompetitionStatus.FINISHED);
        // Archivé : retiré de la liste des élèves, quel que soit le moment
        assertThat(ArenaCompetitionStatus.of(START, END, START.minus(Duration.ofDays(1)), START))
                .isEqualTo(ArenaCompetitionStatus.ARCHIVED);
    }

    @Test
    void countsAndBadgesAddUpByHand() {
        ArenaStatistics statistics = new ArenaStatistics(
                LocalDate.parse("2026-11-01"),
                LocalDate.parse("2026-11-30"),
                List.of(
                        activity(ArenaCompetitionStatus.RUNNING),
                        activity(ArenaCompetitionStatus.RUNNING),
                        activity(ArenaCompetitionStatus.UPCOMING),
                        activity(ArenaCompetitionStatus.ARCHIVED)),
                7,
                List.of(
                        new ChallengeAdoption("FIRST_TRADE", "Premier ordre", "Premier pas", 12, 4),
                        new ChallengeAdoption("COMPETITOR", "Dans l'arène", "Compétiteur", 7, 7),
                        new ChallengeAdoption("PODIUM", "Sur le podium", "Médaillé", 0, 0)));

        // Deux en cours, un à venir, aucun terminé ; l'archivé ne compte dans aucun des trois
        assertThat(statistics.count(ArenaCompetitionStatus.RUNNING)).isEqualTo(2);
        assertThat(statistics.count(ArenaCompetitionStatus.UPCOMING)).isEqualTo(1);
        assertThat(statistics.count(ArenaCompetitionStatus.FINISHED)).isZero();
        // Badges de la période : 4 + 7 + 0 = 11
        assertThat(statistics.badgesAwarded()).isEqualTo(11);
    }

    private static CompetitionActivity activity(ArenaCompetitionStatus status) {
        return new CompetitionActivity(UUID.randomUUID(), "Concours", status, START, END, 5, 3, null, null);
    }
}
