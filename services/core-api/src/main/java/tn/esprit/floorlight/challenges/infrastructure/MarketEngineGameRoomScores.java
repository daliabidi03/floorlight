package tn.esprit.floorlight.challenges.infrastructure;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.challenges.domain.GameRoomScores;

/** Les scores de la Salle des jeux, lus chez market-engine ({@code GET /internal/v1/game-room/leaderboard}). */
@Component
class MarketEngineGameRoomScores implements GameRoomScores {

    static final String LEADERBOARD_PATH = "/internal/v1/game-room/leaderboard";

    private final RestClient client;

    MarketEngineGameRoomScores(@Qualifier("marketEngineRestClient") RestClient client) {
        this.client = client;
    }

    record ScorePayload(UUID ownerId, int score, int passedLevels) {}

    @Override
    public List<PlayerScore> all() {
        try {
            ScorePayload[] payload =
                    client.get().uri(LEADERBOARD_PATH).retrieve().body(ScorePayload[].class);
            if (payload == null) {
                throw new GameRoomScoresUnavailable("réponse vide", null);
            }
            return Arrays.stream(payload)
                    .map(line -> new PlayerScore(line.ownerId(), line.score(), line.passedLevels()))
                    .toList();
        } catch (RestClientException failure) {
            throw new GameRoomScoresUnavailable(failure.getClass().getSimpleName(), failure);
        }
    }
}
