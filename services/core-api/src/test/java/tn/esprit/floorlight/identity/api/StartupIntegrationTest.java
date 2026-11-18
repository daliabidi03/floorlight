package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * L'ouverture de l'application en une lecture (NFR-01, ADR-094) : la même chose que les quatre
 * lectures séparées qu'elle remplace à l'ouverture, ni plus ni moins, et seulement pour soi.
 */
@IntegrationTest
class StartupIntegrationTest {

    private static final String ROUTE = "/api/v1/me/startup";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;
    private String token;

    @BeforeEach
    void openSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        token = api.login(api.registerVerifiedClient("ouverture", "Ouverture"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    @Test
    void theStartupGivesWhatTheFourSeparateReadsGive() {
        api.put("/api/v1/me/watchlist/AAPL", Map.of(), token);
        api.put("/api/v1/me/avatar/gallery", Map.of("key", "fox"), token);

        JsonNode startup = api.body(api.get(ROUTE, token));
        JsonNode profile = api.body(api.get("/api/v1/me", token));

        assertThat(startup.get("profile").get("id")).isEqualTo(profile.get("id"));
        assertThat(startup.get("profile").get("displayName")).isEqualTo(profile.get("displayName"));
        assertThat(startup.get("profile").get("roles")).isEqualTo(profile.get("roles"));
        assertThat(startup.get("profile").get("permissions")).isEqualTo(profile.get("permissions"));
        assertThat(startup.get("preferences")).isEqualTo(api.body(api.get("/api/v1/me/preferences", token)));
        assertThat(startup.get("avatar")).isEqualTo(api.body(api.get("/api/v1/me/avatar", token)));
        assertThat(startup.get("watchlist")).isEqualTo(api.body(api.get("/api/v1/me/watchlist", token)));
        assertThat(startup.get("watchlist").get("items").get(0).get("symbol").asString())
                .isEqualTo("AAPL");
    }

    @Test
    void withoutAPhotoTheAvatarIsNull() {
        assertThat(api.get("/api/v1/me/avatar", token)).hasStatus(204);

        assertThat(api.body(api.get(ROUTE, token)).get("avatar").isNull()).isTrue();
    }

    @Test
    void theStartupNeedsASession() {
        assertThat(mockMvc.get().uri(ROUTE).exchange()).hasStatus(401);
    }
}
