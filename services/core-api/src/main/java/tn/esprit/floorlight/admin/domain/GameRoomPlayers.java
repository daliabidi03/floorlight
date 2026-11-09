package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Le résumé de chaque joueur de la Salle des jeux, tenu par market-engine (EXT-48) : depuis sa
 * dernière remise à zéro, parties de test d'un administrateur exclues.
 */
public interface GameRoomPlayers {

    List<GamePlayer> all();

    /**
     * @param highestPassedLevel le niveau réussi le plus loin dans l'ordre ; nul si aucun
     * @param timeSpentSeconds du début de chaque partie à sa dernière séance jouée, additionnés
     * @param lastActivityAt la dernière séance jouée ; nulle si aucune
     * @param progressResetAt la dernière remise à zéro par l'administration ; nulle si aucune
     */
    record GamePlayer(
            UUID playerId,
            int levelsPlayed,
            int attempts,
            int passedLevels,
            int totalScore,
            String highestPassedLevel,
            Integer highestPassedPosition,
            long timeSpentSeconds,
            Instant lastActivityAt,
            Instant progressResetAt) {

        public static GamePlayer none(UUID playerId) {
            return new GamePlayer(playerId, 0, 0, 0, 0, null, null, 0, null, null);
        }
    }

    class GameRoomPlayersUnavailable extends RuntimeException {

        public GameRoomPlayersUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
