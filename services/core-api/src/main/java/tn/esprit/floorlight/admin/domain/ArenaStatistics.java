package tn.esprit.floorlight.admin.domain;

import java.time.LocalDate;
import java.util.List;

/**
 * Les statistiques de l'Arène sur une période de jours UTC (ADM-11, ADR-026 D8) : concours,
 * inscriptions et défis.
 *
 * @param competitions concours qui finissent pendant la période ou après : en cours, à venir,
 *     terminés pendant la période, puis archivés ; les plus récents d'abord dans chaque groupe
 * @param entries inscriptions faites pendant la période
 */
public record ArenaStatistics(
        LocalDate firstDay,
        LocalDate lastDay,
        List<CompetitionActivity> competitions,
        long entries,
        List<ChallengeAdoption> challenges) {

    public ArenaStatistics {
        competitions = List.copyOf(competitions);
        challenges = List.copyOf(challenges);
    }

    public long count(ArenaCompetitionStatus status) {
        return competitions.stream()
                .filter(competition -> competition.status() == status)
                .count();
    }

    /** Badges gagnés pendant la période : un par défi réussi (ADR-026 D6). */
    public long badgesAwarded() {
        return challenges.stream()
                .mapToLong(ChallengeAdoption::achievedInPeriod)
                .sum();
    }
}
