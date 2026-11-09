package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.admin.domain.GameRoomPlayers.GamePlayer;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedGameRoomPlayers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le suivi des joueurs (EXT-48) : chaque compte avec sa Salle des jeux, réservé à l'administrateur,
 * sans adresse e-mail, et une panne de market-engine dite clairement.
 */
@IntegrationTest
class PlayerFollowUpIntegrationTest {

    private static final String ROUTE = "/api/v1/admin/game-room/players";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private ScriptedGameRoomPlayers players;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private String adminToken;
    private String playerToken;
    private UUID playerId;

    @BeforeEach
    void openSessions() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        players.reset();
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        playerToken = api.login(api.registerVerifiedClient("suivi-joueur", "Joueur suivi"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        playerId = UUID.fromString(
                api.body(api.get("/api/v1/me", playerToken)).get("id").asString());
    }

    @AfterEach
    void restore() {
        players.reset();
    }

    @Test
    void theAdministratorSeesEachPlayerWithTheirGameRoomButNeverAnEmail() {
        Instant played = Instant.parse("2026-11-09T10:00:00Z");
        players.answer(List.of(new GamePlayer(playerId, 2, 5, 1, 155, "marche-tranquille", 1, 1_200, played, null)));

        JsonNode rows = api.body(api.get(ROUTE, adminToken));

        JsonNode player = StreamSupport.stream(rows.spliterator(), false)
                .filter(row -> row.get("playerId").asString().equals(playerId.toString()))
                .findFirst()
                .orElseThrow();
        assertThat(player.get("displayName").asString()).isEqualTo("Joueur suivi");
        assertThat(player.get("roles").get(0).asString()).isEqualTo("TRADER");
        assertThat(player.get("attempts").asInt()).isEqualTo(5);
        assertThat(player.get("totalScore").asInt()).isEqualTo(155);
        assertThat(player.get("highestPassedLevel").asString()).isEqualTo("marche-tranquille");
        assertThat(player.get("timeSpentSeconds").asLong()).isEqualTo(1_200);
        assertThat(player.has("email")).isFalse();
        // Les comptes de démonstration sont listés aussi, chacun une seule fois
        assertThat(StreamSupport.stream(rows.spliterator(), false)
                        .map(row -> row.get("playerId").asString())
                        .distinct()
                        .count())
                .isEqualTo(rows.size());
    }

    @Test
    void onlyTheAdministratorFollowsThePlayers() {
        assertThat(api.get(ROUTE, playerToken)).hasStatus(403);
    }

    @Test
    void aSilentGameRoomAnswers503() {
        players.setUnavailable(true);

        assertThat(api.get(ROUTE, adminToken)).hasStatus(503);
        assertThat(api.body(api.get(ROUTE, adminToken)).get("code").asString()).isEqualTo("GAME_ROOM_UNAVAILABLE");
    }
}
