package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import tn.esprit.floorlight.challenges.application.ChallengeView;
import tn.esprit.floorlight.challenges.domain.Challenge;

/** Les contrats REST des défis et badges de l'Arène (FOR-06, ADR-026 D5-D6). */
final class ChallengeContracts {

    private ChallengeContracts() {}

    record BadgeResponse(
            String name,

            @Schema(
                    description = "Icône que l'interface dessine",
                    allowableValues = {
                        "footprints",
                        "globe",
                        "shield",
                        "repeat",
                        "book-open",
                        "circle-check",
                        "graduation-cap",
                        "swords",
                        "medal"
                    })
            String icon) {}

    record ChallengeResponse(
            @Schema(example = "FIRST_TRADE") String code,
            String title,
            String description,

            @Schema(description = "Nombre d'événements à atteindre")
            int target,

            @Schema(description = "Événements comptés, au plus la cible")
            int progress,

            boolean isCompleted,

            @Schema(
                    description = "Date de l'événement qui a rempli le défi",
                    types = {"string", "null"})
            Instant achievedAt,

            @Schema(description = "Le badge que donne le défi")
            BadgeResponse badge) {

        static ChallengeResponse of(ChallengeView view) {
            Challenge challenge = view.challenge();
            return new ChallengeResponse(
                    challenge.name(),
                    challenge.title(),
                    challenge.description(),
                    challenge.target(),
                    view.progress(),
                    view.achievement().isPresent(),
                    view.achievedAt(),
                    new BadgeResponse(challenge.badgeName(), challenge.badgeIcon()));
        }
    }

    record ChallengesResponse(
            List<ChallengeResponse> challenges,

            @Schema(description = "Badges gagnés : défis réussis")
            int badgeCount) {

        static ChallengesResponse of(List<ChallengeView> views) {
            List<ChallengeResponse> challenges =
                    views.stream().map(ChallengeResponse::of).toList();
            return new ChallengesResponse(challenges, (int)
                    challenges.stream().filter(ChallengeResponse::isCompleted).count());
        }
    }
}
