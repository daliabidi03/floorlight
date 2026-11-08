package tn.esprit.floorlight.challenges.domain;

import java.util.List;
import java.util.UUID;

/**
 * Les scores de la Salle des jeux, tenus par market-engine (EXT-40, ADR-047) : pour chaque joueur,
 * le meilleur score de chaque niveau réussi, additionnés, et le nombre de niveaux réussis.
 */
public interface GameRoomScores {

    record PlayerScore(UUID userId, int score, int passedLevels) {}

    List<PlayerScore> all();

    class GameRoomScoresUnavailable extends RuntimeException {

        public GameRoomScoresUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
