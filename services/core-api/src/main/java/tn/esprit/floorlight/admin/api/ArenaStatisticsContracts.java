package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.admin.domain.ArenaCompetitionStatus;
import tn.esprit.floorlight.admin.domain.ArenaStatistics;
import tn.esprit.floorlight.admin.domain.ChallengeAdoption;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.CompetitionActivity;

/** Contrats de l'onglet « Arène » des statistiques (ADM-11, ADR-026 D8) : jours UTC, comptes clients. */
final class ArenaStatisticsContracts {

    private ArenaStatisticsContracts() {}

    record CompetitionActivityResponse(
            UUID id,
            String title,
            ArenaCompetitionStatus status,
            Instant startsAt,
            Instant endsAt,

            @Schema(description = "Inscrits de la population choisie")
            long participants,

            @Schema(description = "Inscrits dont au moins un ordre a été exécuté dans le portefeuille du concours")
            long tradingParticipants,

            @Schema(
                    description = "Meilleur score final (0.05 = +5 points), une fois le classement figé",
                    nullable = true)
            Double bestScore,

            @Schema(
                    description = "Score final médian des inscrits classés, une fois le classement figé",
                    nullable = true)
            Double medianScore) {

        static CompetitionActivityResponse of(CompetitionActivity activity) {
            return new CompetitionActivityResponse(
                    activity.id(),
                    activity.title(),
                    activity.status(),
                    activity.startsAt(),
                    activity.endsAt(),
                    activity.participants(),
                    activity.tradingParticipants(),
                    activity.bestScore(),
                    activity.medianScore());
        }
    }

    record ChallengeAdoptionResponse(
            @Schema(example = "FIRST_TRADE") String code,
            String title,
            String badgeName,

            @Schema(
                    description =
                            "Comptes dont la réussite a été constatée (à l'ouverture de l'Arène), depuis toujours")
            long accounts,

            @Schema(description = "Parmi eux, réussites datées de la période")
            long achievedInPeriod) {

        static ChallengeAdoptionResponse of(ChallengeAdoption adoption) {
            return new ChallengeAdoptionResponse(
                    adoption.code(),
                    adoption.title(),
                    adoption.badgeName(),
                    adoption.accounts(),
                    adoption.achievedInPeriod());
        }
    }

    record ArenaStatisticsResponse(
            @Schema(description = "Premier jour UTC de la période")
            LocalDate firstDay,

            @Schema(description = "Dernier jour UTC de la période : aujourd'hui")
            LocalDate lastDay,

            ClientPopulation population,
            long runningCompetitions,
            long upcomingCompetitions,

            @Schema(description = "Concours terminés pendant la période (hors archivés)")
            long finishedCompetitions,

            @Schema(description = "Inscriptions faites pendant la période")
            long entries,

            @Schema(description = "Badges gagnés pendant la période : un par défi réussi")
            long badgesAwarded,

            @Schema(
                    description =
                            "Concours qui finissent pendant la période ou après : en cours, à venir, terminés, archivés ; les plus récents d'abord dans chaque groupe")
            List<CompetitionActivityResponse> competitions,

            @Schema(description = "Chaque défi du catalogue, dans l'ordre de l'Arène")
            List<ChallengeAdoptionResponse> challenges,

            Instant computedAt) {

        static ArenaStatisticsResponse of(ArenaStatistics statistics, ClientPopulation population, Instant computedAt) {
            return new ArenaStatisticsResponse(
                    statistics.firstDay(),
                    statistics.lastDay(),
                    population,
                    statistics.count(ArenaCompetitionStatus.RUNNING),
                    statistics.count(ArenaCompetitionStatus.UPCOMING),
                    statistics.count(ArenaCompetitionStatus.FINISHED),
                    statistics.entries(),
                    statistics.badgesAwarded(),
                    statistics.competitions().stream()
                            .map(CompetitionActivityResponse::of)
                            .toList(),
                    statistics.challenges().stream()
                            .map(ChallengeAdoptionResponse::of)
                            .toList(),
                    computedAt);
        }
    }
}
