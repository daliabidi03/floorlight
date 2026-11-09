package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.admin.domain.PlayerFollowUp;

/** Les échanges du suivi des joueurs (EXT-48). */
public final class PlayerFollowUpContracts {

    private PlayerFollowUpContracts() {}

    @Schema(description = "Un joueur : son compte, ses leçons lues et sa Salle des jeux, sans adresse e-mail")
    public record PlayerFollowUpResponse(
            UUID playerId,
            String displayName,
            @Schema(description = "CLIENT ou COLLABORATOR") String accountType,
            List<String> roles,

            @Schema(description = "ACTIVE, DISABLED, PENDING_VERIFICATION…")
            String status,

            boolean isDemo,
            int lessonsRead,
            int levelsPlayed,

            @Schema(description = "Parties commencées depuis la dernière remise à zéro")
            int attempts,

            int passedLevels,

            @Schema(description = "Le meilleur score de chaque niveau réussi, additionnés")
            int totalScore,

            @Schema(
                    types = {"string", "null"},
                    description = "Niveau réussi le plus loin ; nul si aucun")
            String highestPassedLevel,

            @Schema(types = {"integer", "null"}) Integer highestPassedPosition,

            @Schema(description = "Du début de chaque partie à sa dernière séance jouée")
            long timeSpentSeconds,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant lastActivityAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant progressResetAt) {

        static PlayerFollowUpResponse of(PlayerFollowUp row) {
            return new PlayerFollowUpResponse(
                    row.playerId(),
                    row.displayName(),
                    row.accountType(),
                    row.roles(),
                    row.status(),
                    row.isDemo(),
                    row.lessonsRead(),
                    row.game().levelsPlayed(),
                    row.game().attempts(),
                    row.game().passedLevels(),
                    row.game().totalScore(),
                    row.game().highestPassedLevel(),
                    row.game().highestPassedPosition(),
                    row.game().timeSpentSeconds(),
                    row.lastActivityAt(),
                    row.game().progressResetAt());
        }
    }
}
