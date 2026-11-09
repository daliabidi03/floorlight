package tn.esprit.floorlight.admin.infrastructure;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers;

/** Le résumé de chaque joueur, lu chez market-engine ({@code GET /internal/v1/game-room/players}). */
@Component
class MarketEngineGameRoomPlayers implements GameRoomPlayers {

    static final String PLAYERS_PATH = "/internal/v1/game-room/players";

    private final RestClient client;

    MarketEngineGameRoomPlayers(@Qualifier("marketEngineRestClient") RestClient client) {
        this.client = client;
    }

    record PlayerPayload(
            UUID playerId,
            int levelsPlayed,
            int attempts,
            int passedLevels,
            int totalScore,
            String highestPassedLevel,
            Integer highestPassedPosition,
            long timeSpentSeconds,
            Instant lastActivityAt,
            Instant progressResetAt) {}

    @Override
    public List<GamePlayer> all() {
        try {
            PlayerPayload[] payload = client.get().uri(PLAYERS_PATH).retrieve().body(PlayerPayload[].class);
            if (payload == null) {
                throw new GameRoomPlayersUnavailable("réponse vide", null);
            }
            return Arrays.stream(payload)
                    .map(player -> new GamePlayer(
                            player.playerId(),
                            player.levelsPlayed(),
                            player.attempts(),
                            player.passedLevels(),
                            player.totalScore(),
                            player.highestPassedLevel(),
                            player.highestPassedPosition(),
                            player.timeSpentSeconds(),
                            player.lastActivityAt(),
                            player.progressResetAt()))
                    .toList();
        } catch (RestClientException failure) {
            throw new GameRoomPlayersUnavailable(failure.getClass().getSimpleName(), failure);
        }
    }
}
