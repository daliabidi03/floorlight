package tn.esprit.floorlight.structuring;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * La structuration par l'API (EXT-145, EXT-146) : l'analyste construit et publie, l'administration
 * valide, le trader lit et adopte. Le modèle non publié d'un autre répond 404 (IDOR) ; chaque geste
 * est audité ; adopter ne passe aucun ordre.
 */
@IntegrationTest
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class StructuringApiIntegrationTest {

    private static final String MODELS = "/api/v1/structuring/model-portfolios";
    private static final String POLICIES = "/api/v1/structuring/diversification-policies";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private QuoteCache quotes;

    @Autowired
    private ScriptedRiskCalculator calculator;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String analyst;
    private String otherAnalyst;
    private String admin;
    private String trader;
    private String instructor;

    @BeforeAll
    void openSessions() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        analyst = tokenOf(Role.ANALYST);
        admin = tokenOf(Role.ADMIN);
        trader = tokenOf(Role.TRADER);
        instructor = tokenOf(Role.INSTRUCTOR);
        String email = api.registerVerifiedClient("analyste-bis", "Analyste bis");
        String userId = api.body(api.get("/api/v1/admin/users?query=" + email, admin))
                .get("items")
                .get(0)
                .get("id")
                .asString();
        assertThat(api.put("/api/v1/admin/users/" + userId + "/roles", Map.of("roles", List.of("ANALYST")), admin))
                .hasStatusOk();
        otherAnalyst = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
    }

    @BeforeEach
    void quotes() {
        calculator.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        MarketQuotes.publish(quotes, "AIR", "150");
    }

    /** Un trader neuf : le compte de démonstration a peut-être déjà ses portefeuilles au complet. */
    private String freshTrader() {
        return api.login(api.registerVerifiedClient("adoption", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private String tokenOf(Role role) {
        DemoAccountsService.DemoAccount demo = DemoAccountsService.DEMO_ACCOUNTS.stream()
                .filter(account -> account.role() == role)
                .findFirst()
                .orElseThrow();
        return api.login(demo.email(), TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
    }

    private static Map<String, Object> model(String name, String appleWeight, String airbusWeight) {
        return Map.of(
                "name",
                name,
                "description",
                "Actions américaines et européennes",
                "referenceCurrency",
                "USD",
                "lines",
                List.of(
                        Map.of("symbol", "AAPL", "weight", appleWeight),
                        Map.of("symbol", "air", "weight", airbusWeight)));
    }

    private String createModel(String token, String name) {
        MvcTestResult created = api.post(MODELS, model(name, "0.6", "0.4"), token);
        assertThat(created).hasStatus(HttpStatus.CREATED);
        return api.body(created).get("id").asString();
    }

    private int audited(String action, String targetId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = ? AND target_id = ?",
                Integer.class,
                action,
                targetId);
        return count == null ? 0 : count;
    }

    private static boolean contains(JsonNode list, String id) {
        for (JsonNode item : list) {
            if (item.get("id").asString().equals(id)) {
                return true;
            }
        }
        return false;
    }

    @Test
    void theAnalystBuildsAModelThatOnlyAppearsToOthersOncePublished() {
        String modelId = createModel(analyst, "Coeur mondial");

        assertThat(audited("MODEL_PORTFOLIO_CREATED", modelId)).isEqualTo(1);
        JsonNode mine = api.body(api.get(MODELS, analyst));
        assertThat(contains(mine, modelId)).isTrue();
        assertThat(contains(api.body(api.get(MODELS, trader)), modelId)).isFalse();
        assertThat(api.get(MODELS + "/" + modelId + "/risk", trader)).hasStatus(HttpStatus.NOT_FOUND);

        JsonNode published = api.body(api.put(MODELS + "/" + modelId + "/publication", Map.of(), analyst));
        assertThat(published.get("isPublished").asBoolean()).isTrue();
        assertThat(published.get("lines").get(1).get("symbol").asString()).isEqualTo("AIR");
        assertThat(audited("MODEL_PORTFOLIO_PUBLISHED", modelId)).isEqualTo(1);

        JsonNode seenByTrader = api.body(api.get(MODELS, trader));
        assertThat(contains(seenByTrader, modelId)).isTrue();
        assertThat(api.get(MODELS + "/" + modelId + "/risk", trader)).hasStatusOk();
        assertThat(api.body(api.get(MODELS + "/" + modelId + "/risk", trader))
                        .get("nominal")
                        .asString())
                .isEqualTo("100000");
        // 60 % de 100 000 USD : 60 000 USD d'Apple à 100 USD, soit 600 titres
        RiskQuery.RiskHolding apple =
                calculator.lastQuery().orElseThrow().holdings().get(0);
        assertThat(apple.value()).isEqualByComparingTo("60000");
        assertThat(apple.quantity()).isEqualByComparingTo("600");

        assertThat(api.delete(MODELS + "/" + modelId + "/publication", analyst)).hasStatusOk();
        assertThat(audited("MODEL_PORTFOLIO_UNPUBLISHED", modelId)).isEqualTo(1);
        assertThat(contains(api.body(api.get(MODELS, trader)), modelId)).isFalse();
    }

    @Test
    void anotherAnalystCanNeitherSeeNorPublishAModelThatIsNotTheirs() {
        String modelId = createModel(analyst, "Prive");

        assertThat(contains(api.body(api.get(MODELS, otherAnalyst)), modelId)).isFalse();
        assertThat(api.put(MODELS + "/" + modelId + "/publication", Map.of(), otherAnalyst))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(api.get(MODELS + "/" + modelId + "/risk", otherAnalyst)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void aModelWhoseWeightsDoNotMakeOneWholeIsRefused() {
        MvcTestResult refused = api.post(MODELS, model("Incomplet", "0.6", "0.3"), analyst);

        assertThat(refused).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(api.body(refused).get("code").asString()).isEqualTo("MODEL_WEIGHTS_NOT_WHOLE");
    }

    @Test
    void aPolicyWhoseTargetNoLimitKnowsIsRefusedBeforeAnyoneCanAdoptIt() {
        MvcTestResult refused = api.post(
                POLICIES,
                Map.of(
                        "name",
                        "Zone inconnue",
                        "rules",
                        List.of(Map.of(
                                "kind", "MAX_ZONE_WEIGHT", "target", "MARS", "threshold", "0.5", "severity", "WARN"))),
                analyst);

        assertThat(refused).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(api.body(refused).get("code").asString()).isEqualTo("LIMIT_TARGET_INVALID");
    }

    @Test
    void onlyTheAnalystAndTheAdministratorBuildAndOnlyTheAdministratorReviews() {
        assertThat(api.post(MODELS, model("Trader", "0.5", "0.5"), trader)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(api.post(MODELS, model("Formateur", "0.5", "0.5"), instructor))
                .hasStatus(HttpStatus.FORBIDDEN);
        assertThat(api.post(MODELS, model("Admin", "0.5", "0.5"), admin)).hasStatus(HttpStatus.CREATED);

        String policyId = proposePolicy();
        assertThat(api.post(POLICIES + "/" + policyId + "/review", Map.of("isApproved", true), analyst))
                .hasStatus(HttpStatus.FORBIDDEN);
        assertThat(api.post(POLICIES, policyBody(), trader)).hasStatus(HttpStatus.FORBIDDEN);
    }

    private static Map<String, Object> policyBody() {
        return Map.of(
                "name",
                "Pas plus de 30 % par secteur",
                "rules",
                List.of(
                        Map.of("kind", "MAX_SECTOR_WEIGHT", "threshold", "0.30", "severity", "WARN"),
                        Map.of("kind", "MAX_POSITION_WEIGHT", "threshold", "0.25", "severity", "BLOCK")));
    }

    private String proposePolicy() {
        MvcTestResult proposed = api.post(POLICIES, policyBody(), analyst);
        assertThat(proposed).hasStatus(HttpStatus.CREATED);
        return api.body(proposed).get("id").asString();
    }

    @Test
    void aValidatedPolicyBecomesTheLimitsOfThePortfolioOfTheTraderWhoAdoptsIt() {
        trader = freshTrader();
        String policyId = proposePolicy();
        assertThat(audited("DIVERSIFICATION_POLICY_PROPOSED", policyId)).isEqualTo(1);
        assertThat(contains(api.body(api.get(POLICIES, trader)), policyId)).isFalse();
        String portfolioId = traderPortfolio();
        assertThat(api.post(POLICIES + "/" + policyId + "/adoptions", Map.of("portfolioId", portfolioId), trader))
                .hasStatus(HttpStatus.NOT_FOUND);

        JsonNode reviewed = api.body(
                api.post(POLICIES + "/" + policyId + "/review", Map.of("isApproved", true, "note", "Conforme"), admin));
        assertThat(reviewed.get("status").asString()).isEqualTo("APPROVED");
        assertThat(audited("DIVERSIFICATION_POLICY_REVIEWED", policyId)).isEqualTo(1);
        assertThat(api.post(POLICIES + "/" + policyId + "/review", Map.of("isApproved", false), admin))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(contains(api.body(api.get(POLICIES, trader)), policyId)).isTrue();

        Integer ordersBefore = jdbcTemplate.queryForObject("SELECT count(*) FROM core.orders", Integer.class);
        assertThat(api.post(POLICIES + "/" + policyId + "/adoptions", Map.of("portfolioId", portfolioId), trader))
                .hasStatus(HttpStatus.NO_CONTENT);

        JsonNode limits = api.body(api.get("/api/v1/portfolios/" + portfolioId + "/risk-limits", trader));
        boolean hasSectorRule = false;
        for (JsonNode rule : limits.get("rules")) {
            if (rule.get("kind").asString().equals("MAX_SECTOR_WEIGHT")
                    && !rule.get("isPlatformDefault").asBoolean()) {
                hasSectorRule = rule.get("threshold").asString().startsWith("0.30");
            }
        }
        assertThat(hasSectorRule).isTrue();
        assertThat(audited("DIVERSIFICATION_POLICY_ADOPTED", policyId)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM core.orders", Integer.class))
                .isEqualTo(ordersBefore);
        // Le portefeuille d'un autre n'existe pas pour moi
        assertThat(api.post(POLICIES + "/" + policyId + "/adoptions", Map.of("portfolioId", portfolioId), analyst))
                .hasStatus(HttpStatus.FORBIDDEN);
    }

    private String traderPortfolio() {
        return api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Politique", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }
}
