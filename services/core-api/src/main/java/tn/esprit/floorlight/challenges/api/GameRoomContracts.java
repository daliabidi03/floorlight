package tn.esprit.floorlight.challenges.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import tn.esprit.floorlight.challenges.application.GameRoomLeaderboardView;
import tn.esprit.floorlight.challenges.application.GameRoomStandingView;

/** Le classement de la Salle des jeux, tel que l'Arène l'affiche (EXT-40). */
final class GameRoomContracts {

    private GameRoomContracts() {}

    record GameRoomStandingResponse(
            int rank,
            @Schema(description = "Pseudonyme du compte") String displayName,
            @Schema(description = "Ma ligne") boolean isMe,

            @Schema(description = "Le meilleur score de chaque niveau réussi, additionnés (F-GAM-02)")
            int score,

            @Schema(description = "Nombre de niveaux réussis")
            int passedLevels) {

        static GameRoomStandingResponse of(GameRoomStandingView view) {
            return new GameRoomStandingResponse(
                    view.rank(), view.displayName(), view.isMe(), view.score(), view.passedLevels());
        }
    }

    record GameRoomLeaderboardResponse(
            @Schema(description = "Instant de la lecture") Instant asOf,

            @Schema(description = "Nombre de joueurs classés")
            int playerCount,

            @Schema(description = "Les premiers, 50 au plus")
            List<GameRoomStandingResponse> top,

            @Schema(
                    description = "Ma ligne, ou null si je n'ai encore réussi aucun niveau",
                    types = {"object", "null"})
            GameRoomStandingResponse me) {

        static GameRoomLeaderboardResponse of(GameRoomLeaderboardView view) {
            return new GameRoomLeaderboardResponse(
                    view.asOf(),
                    view.playerCount(),
                    view.top().stream().map(GameRoomStandingResponse::of).toList(),
                    view.me().map(GameRoomStandingResponse::of).orElse(null));
        }
    }
}
