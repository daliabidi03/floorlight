package tn.esprit.floorlight.challenges.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.GameRoomScoresUnavailable;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.PlayerScore;

/** Lecture des scores de la Salle des jeux auprès d'un faux market-engine local (EXT-40). */
class MarketEngineGameRoomScoresTest {

    private static final UUID PLAYER = UUID.fromString("7d1f9a52-2c4e-4b8a-9f0e-3a6b5c4d2e10");

    private HttpServer server;

    private MarketEngineGameRoomScores scoresAnswering(int status, String body) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(MarketEngineGameRoomScores.LEADERBOARD_PATH, exchange -> {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        });
        server.start();
        return scoresAt("http://127.0.0.1:" + server.getAddress().getPort());
    }

    private static MarketEngineGameRoomScores scoresAt(String url) {
        return new MarketEngineGameRoomScores(RestClient.builder().baseUrl(url).build());
    }

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void eachLineBecomesAPlayerScore() throws IOException {
        String body = "[{\"ownerId\": \"" + PLAYER + "\", \"score\": 1240, \"passedLevels\": 3}]";

        assertThat(scoresAnswering(200, body).all()).containsExactly(new PlayerScore(PLAYER, 1240, 3));
    }

    @Test
    void aServerErrorMakesTheScoresUnavailable() throws IOException {
        MarketEngineGameRoomScores scores = scoresAnswering(503, "{\"code\": \"SERVICE_TOKEN_NOT_CONFIGURED\"}");

        assertThatThrownBy(scores::all).isInstanceOf(GameRoomScoresUnavailable.class);
    }

    @Test
    void anAbsentEngineMakesTheScoresUnavailable() {
        assertThatThrownBy(scoresAt("http://127.0.0.1:1")::all).isInstanceOf(GameRoomScoresUnavailable.class);
    }
}
