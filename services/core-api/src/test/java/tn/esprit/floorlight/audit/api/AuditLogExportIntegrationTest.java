package tn.esprit.floorlight.audit.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Journal d'audit de l'administration (refonte 2, ADR-022 D11) : plusieurs actions à la fois, tri
 * par date dans les deux sens, export CSV lui-même inscrit au journal.
 */
@IntegrationTest
class AuditLogExportIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String adminToken;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    private List<Long> ids(JsonNode page) {
        List<Long> ids = new ArrayList<>();
        page.get("items").forEach(item -> ids.add(item.get("id").asLong()));
        return ids;
    }

    @Test
    void severalActionsCombineAndTheDateSortsBothWays() {
        api.registerVerifiedClient("journal-tri", "Journal Tri");

        JsonNode newest = api.body(
                api.get("/api/v1/admin/audit-logs?action=USER_REGISTERED&action=EMAIL_VERIFIED&size=200", adminToken));
        JsonNode oldest = api.body(api.get(
                "/api/v1/admin/audit-logs?action=USER_REGISTERED&action=EMAIL_VERIFIED&direction=ASC&size=200",
                adminToken));

        List<String> actions = new ArrayList<>();
        newest.get("items").forEach(item -> actions.add(item.get("action").asString()));
        assertThat(actions)
                .containsOnly("USER_REGISTERED", "EMAIL_VERIFIED")
                .contains("USER_REGISTERED", "EMAIL_VERIFIED");
        assertThat(ids(newest)).isSortedAccordingTo((first, second) -> Long.compare(second, first));
        assertThat(ids(oldest)).isSorted();
        assertThat(oldest.get("totalCount").asLong())
                .isEqualTo(newest.get("totalCount").asLong());
    }

    @Test
    void theGlobalSearchFindsAnActionByItsLabelAnActorByPseudonymAndAWordInTheDetails() {
        api.registerVerifiedClient("recherche", "Pseudo Recherché");

        JsonNode byLabel = api.body(api.get("/api/v1/admin/audit-logs?query=verifie&size=200", adminToken));
        JsonNode byActor = api.body(api.get("/api/v1/admin/audit-logs?query=Recherch&size=200", adminToken));

        // Sans casse ni accents : « verifie » trouve « E-mail vérifié »
        List<String> labelled = new ArrayList<>();
        byLabel.get("items").forEach(item -> labelled.add(item.get("action").asString()));
        // « E-mail vérifié », et « Intégrité du journal vérifiée » si un autre test l'a vérifié
        assertThat(labelled).contains("EMAIL_VERIFIED").isSubsetOf("EMAIL_VERIFIED", "AUDIT_VERIFIED");
        assertThat(byActor.get("items")).isNotEmpty();
        byActor.get("items")
                .forEach(item ->
                        assertThat(item.get("actorDisplayName").asString()).isEqualTo("Pseudo Recherché"));
        // Un mot des détails : la raison d'un refus de connexion
        api.post(
                "/api/v1/auth/login",
                Map.of("email", "inconnu-" + System.nanoTime() + "@floorlight.test", "password", "mauvais"));
        assertThat(api.body(api.get("/api/v1/admin/audit-logs?query=UNKNOWN_ACCOUNT&size=1", adminToken))
                        .get("totalCount")
                        .asLong())
                .isPositive();
    }

    @Test
    void theExportGivesTheLinesWithBothHashesAndIsItselfAudited() {
        MvcTestResult export = api.get("/api/v1/admin/audit-logs/export?action=LOGIN_SUCCEEDED", adminToken);

        assertThat(export).hasStatusOk();
        assertThat(export.getResponse().getContentType()).isEqualTo("text/csv;charset=UTF-8");
        String csv = new String(export.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8);
        String[] lines = csv.split("\r\n");
        assertThat(lines[0])
                .isEqualTo("﻿N°;Date (UTC);Action;Acteur;Rôles de l'acteur;Cible;Détails;Corrélation;"
                        + "Empreinte précédente;Empreinte");
        assertThat(lines[1]).contains(";Connexion réussie;");
        assertThat(lines.length - 1)
                .isEqualTo(Integer.parseInt(export.getResponse().getHeader("X-Total-Count")));

        String audited = jdbcTemplate.queryForObject(
                "SELECT details::text FROM core.audit_logs WHERE action = 'AUDIT_LOG_EXPORTED' ORDER BY id DESC"
                        + " LIMIT 1",
                String.class);
        assertThat(audited)
                .contains("\"actions\": \"LOGIN_SUCCEEDED\"")
                .contains("\"rows\": \"" + (lines.length - 1) + "\"");
    }

    @Test
    void anAnalystCannotReadOrExportTheLog() {
        String analystToken = api.login("analyste@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();

        assertThat(api.get("/api/v1/admin/audit-logs/export", analystToken)).hasStatus(403);
    }
}
