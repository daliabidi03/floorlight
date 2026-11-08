package tn.esprit.floorlight.challenges.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.challenges.domain.GameRoomScores.PlayerScore;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedGameRoomScores;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le classement de la Salle des jeux dans l'Arène (EXT-40) : les scores de market-engine, les
 * pseudonymes de core-api, ma ligne, et une panne de market-engine dite clairement.
 */
@IntegrationTest
class GameRoomLeaderboardIntegrationTest {

    private static final String ROUTE = "/api/v1/arena/game-room/leaderboard";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private ScriptedGameRoomScores scores;

    private ApiClient api;
    private String alice;
    private String bob;
    private UUID aliceId;
    private UUID bobId;

    @BeforeEach
    void openSessions() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        scores.reset();
        alice = api.login(api.registerVerifiedClient("jeux-alice", "Alice J."), ApiClient.STRONG_PASSWORD)
                .accessToken();
        bob = api.login(api.registerVerifiedClient("jeux-bob", "Bob J."), ApiClient.STRONG_PASSWORD)
                .accessToken();
        aliceId = idOf(alice);
        bobId = idOf(bob);
    }

    @AfterEach
    void restore() {
        scores.reset();
    }

    private UUID idOf(String accessToken) {
        return UUID.fromString(
                api.body(api.get("/api/v1/me", accessToken)).get("id").asString());
    }

    @Test
    void theLeaderboardNamesEachPlayerAndMarksMyLine() {
        UUID departed = UUID.randomUUID();
        scores.answer(List.of(
                new PlayerScore(bobId, 900, 2), new PlayerScore(aliceId, 1500, 3), new PlayerScore(departed, 900, 2)));

        MvcTestResult read = api.get(ROUTE, alice);

        assertThat(read).hasStatusOk();
        JsonNode board = api.body(read);
        assertThat(board.get("playerCount").asInt()).isEqualTo(3);
        JsonNode top = board.get("top");
        assertThat(top.get(0).get("displayName").asString()).isEqualTo("Alice J.");
        assertThat(top.get(0).get("rank").asInt()).isEqualTo(1);
        assertThat(top.get(0).get("isMe").asBoolean()).isTrue();
        // Bob et un compte inconnu, à égalité : même rang, et jamais d'identifiant ni d'e-mail
        assertThat(top.get(1).get("rank").asInt()).isEqualTo(2);
        assertThat(top.get(2).get("rank").asInt()).isEqualTo(2);
        assertThat(List.of(
                        top.get(1).get("displayName").asString(),
                        top.get(2).get("displayName").asString()))
                .containsExactlyInAnyOrder("Bob J.", "Participant");
        assertThat(board.toString()).doesNotContain(bobId.toString()).doesNotContain("@");
        assertThat(board.get("me").get("score").asInt()).isEqualTo(1500);
    }

    @Test
    void aPlayerWithoutAPassedLevelHasNoLine() {
        scores.answer(List.of(new PlayerScore(aliceId, 1500, 3)));

        JsonNode board = api.body(api.get(ROUTE, bob));

        assertThat(board.get("me").isNull()).isTrue();
        assertThat(board.get("top")).hasSize(1);
    }

    @Test
    void anUnreachableMarketEngineIsSaidClearly() {
        scores.setUnavailable(true);

        MvcTestResult read = api.get(ROUTE, alice);

        assertThat(read).hasStatus(503);
        assertThat(api.body(read).get("code").asString()).isEqualTo("GAME_ROOM_UNAVAILABLE");
    }

    @Test
    void theLeaderboardNeedsASignedInPlayer() {
        assertThat(mockMvc.get().uri(ROUTE)).hasStatus(401);
    }
}
