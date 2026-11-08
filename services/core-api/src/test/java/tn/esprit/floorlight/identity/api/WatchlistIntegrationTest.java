package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ma liste de suivi (EXT-42, ADR-048 D1) : suivre un instrument du catalogue, le retirer, 50 au
 * plus ; elle est dans l'export de mes données et part avec la suppression du compte.
 */
@IntegrationTest
class WatchlistIntegrationTest {

    private static final String ROUTE = "/api/v1/me/watchlist";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbc;

    private ApiClient api;
    private String token;
    private UUID userId;

    @BeforeEach
    void openSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        token = api.login(api.registerVerifiedClient("suivi", "Suivi"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        userId =
                UUID.fromString(api.body(api.get("/api/v1/me", token)).get("id").asString());
    }

    private static java.util.List<String> symbolsOf(JsonNode watchlist) {
        java.util.List<String> symbols = new java.util.ArrayList<>();
        watchlist.get("items").forEach(item -> symbols.add(item.get("symbol").asString()));
        return symbols;
    }

    @Test
    void anInstrumentIsWatchedOnceThenRemoved() {
        assertThat(symbolsOf(api.body(api.get(ROUTE, token)))).isEmpty();

        api.put(ROUTE + "/AAPL", Map.of(), token);
        MvcTestResult twice = api.put(ROUTE + "/AAPL", Map.of(), token);
        MvcTestResult second = api.put(ROUTE + "/EURUSD", Map.of(), token);

        assertThat(twice).hasStatusOk();
        JsonNode watchlist = api.body(second);
        assertThat(symbolsOf(watchlist)).containsExactly("AAPL", "EURUSD");
        assertThat(watchlist.get("items").get(0).get("name").asString()).isEqualTo("Apple Inc.");
        assertThat(watchlist.get("items").get(1).get("assetClass").asString()).isEqualTo("FOREX");
        assertThat(watchlist.get("limit").asInt()).isEqualTo(50);

        MvcTestResult removed = api.delete(ROUTE + "/AAPL", token);
        assertThat(removed).hasStatusOk();
        assertThat(symbolsOf(api.body(removed))).containsExactly("EURUSD");
        assertThat(symbolsOf(api.body(api.delete(ROUTE + "/AAPL", token)))).containsExactly("EURUSD");
    }

    @Test
    void onlyCatalogueInstrumentsAreWatchedAndFiftyAtMost() {
        MvcTestResult unknown = api.put(ROUTE + "/INCONNU", Map.of(), token);
        assertThat(unknown).hasStatus(404);
        assertThat(api.body(unknown).get("code").asString()).isEqualTo("INSTRUMENT_NOT_FOUND");
        assertThat(api.put(ROUTE + "/pas-un-symbole", Map.of(), token)).hasStatus(400);

        for (int index = 0; index < 50; index++) {
            jdbc.update(
                    "INSERT INTO core.watchlist_items (user_id, symbol, added_at) VALUES (?, ?, ?)",
                    userId,
                    "X" + index,
                    OffsetDateTime.now());
        }
        MvcTestResult full = api.put(ROUTE + "/AAPL", Map.of(), token);

        assertThat(full).hasStatus(422);
        assertThat(api.body(full).get("code").asString()).isEqualTo("WATCHLIST_FULL");
        // Un instrument qui a quitté le catalogue reste listé, sans nom
        JsonNode watchlist = api.body(api.get(ROUTE, token));
        assertThat(watchlist.get("items").get(0).get("name").isNull()).isTrue();
    }

    @Test
    void theWatchlistBelongsToItsOwnerAndLeavesWithTheAccount() {
        api.put(ROUTE + "/AIR", Map.of(), token);
        String other = api.login(api.registerVerifiedClient("suivi-autre", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(symbolsOf(api.body(api.get(ROUTE, other)))).isEmpty();
        assertThat(mockMvc.get().uri(ROUTE)).hasStatus(401);
        JsonNode export = api.body(api.get("/api/v1/me/export", token));
        assertThat(export.get("listeDeSuivi").get(0).get("symbol").asString()).isEqualTo("AIR");

        assertThat(api.post("/api/v1/me/deletion", Map.of("password", ApiClient.STRONG_PASSWORD), token))
                .hasStatus(204);
        Integer left = jdbc.queryForObject(
                "SELECT count(*) FROM core.watchlist_items WHERE user_id = ?", Integer.class, userId);
        assertThat(left).isZero();
    }
}
