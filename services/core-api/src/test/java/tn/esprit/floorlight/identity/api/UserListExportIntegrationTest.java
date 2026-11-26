package tn.esprit.floorlight.identity.api;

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
 * Liste des comptes de l'administration (refonte 2, ADR-022 D11) : tri par le serveur sur toute la
 * liste, et export CSV de la liste filtrée, inscrit au journal d'audit.
 */
@IntegrationTest
class UserListExportIntegrationTest {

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

    private List<String> names(String query) {
        JsonNode items =
                api.body(api.get("/api/v1/admin/users?" + query, adminToken)).get("items");
        List<String> names = new ArrayList<>();
        items.forEach(item -> names.add(item.get("displayName").asString()));
        return names;
    }

    @Test
    void theServerSortsTheWholeListByPseudonymInBothDirections() {
        api.registerVerifiedClient("tri-a", "Tri-Test Abeille");
        api.registerVerifiedClient("tri-z", "Tri-Test Zèbre");
        api.registerVerifiedClient("tri-m", "Tri-Test Mouette");

        assertThat(names("query=Tri-Test&sort=DISPLAY_NAME&direction=ASC"))
                .containsExactly("Tri-Test Abeille", "Tri-Test Mouette", "Tri-Test Zèbre");
        assertThat(names("query=Tri-Test&sort=DISPLAY_NAME&direction=DESC"))
                .containsExactly("Tri-Test Zèbre", "Tri-Test Mouette", "Tri-Test Abeille");
        // Par défaut, les plus récents d'abord
        assertThat(names("query=Tri-Test")).containsExactly("Tri-Test Mouette", "Tri-Test Zèbre", "Tri-Test Abeille");
    }

    @Test
    void aNeverConnectedAccountComesLastWhateverTheDirectionOfTheLastLogin() {
        String email = ApiClient.uniqueEmail("jamais");
        api.post(
                "/api/v1/admin/users",
                Map.of("email", email, "displayName", "Jamais Connecté", "roles", List.of("ANALYST")),
                adminToken);

        List<String> ascending = names("accountType=COLLABORATOR&sort=LAST_LOGIN&direction=ASC&size=100");
        List<String> descending = names("accountType=COLLABORATOR&sort=LAST_LOGIN&direction=DESC&size=100");

        assertThat(ascending.indexOf("Jamais Connecté")).isGreaterThan(ascending.indexOf("Admin (démo)"));
        assertThat(descending.indexOf("Jamais Connecté")).isGreaterThan(descending.indexOf("Admin (démo)"));
    }

    @Test
    void theExportGivesTheFilteredAccountsForExcelAndIsAudited() {
        api.registerVerifiedClient("export", "=Formule exportée");

        MvcTestResult export =
                api.get("/api/v1/admin/users/export?query=Formule&sort=DISPLAY_NAME&direction=ASC", adminToken);

        assertThat(export).hasStatusOk();
        assertThat(export.getResponse().getContentType()).isEqualTo("text/csv;charset=UTF-8");
        assertThat(export.getResponse().getHeader("Content-Disposition")).contains("comptes-floorlight.csv");
        assertThat(export.getResponse().getHeader("X-Total-Count")).isEqualTo("1");
        String csv = new String(export.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8);
        assertThat(csv).startsWith("﻿Pseudonyme;E-mail;Type;Rôles;Statut;");
        String[] lines = csv.split("\r\n");
        assertThat(lines).hasSize(2);
        // Un pseudonyme qui commencerait une formule est neutralisé
        assertThat(lines[1]).startsWith("'=Formule exportée;export-").contains(";Client;Apprenant;Actif;non;non;non;");

        String audited = jdbcTemplate.queryForObject(
                "SELECT details::text FROM core.audit_logs WHERE action = 'USERS_EXPORTED' ORDER BY id DESC LIMIT 1",
                String.class);
        // Le texte cherché n'est jamais écrit au journal : seulement qu'il y en avait un
        assertThat(audited)
                .contains("\"rows\": \"1\"")
                .contains("\"text\": \"oui\"")
                .doesNotContain("Formule");
    }

    @Test
    void aTraderCannotExportTheAccounts() {
        String traderToken = api.login("trader@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();

        assertThat(api.get("/api/v1/admin/users/export", traderToken)).hasStatus(403);
    }
}
