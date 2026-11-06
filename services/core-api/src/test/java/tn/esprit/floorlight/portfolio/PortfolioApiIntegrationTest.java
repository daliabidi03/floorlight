package tn.esprit.floorlight.portfolio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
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

/** Portefeuilles virtuels sur une vraie base (TRD-04, OBJ-04, SEC-04). */
@IntegrationTest
class PortfolioApiIntegrationTest {

    private static final String ROUTE = "/api/v1/portfolios";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private String trader;

    @BeforeEach
    void openATraderSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("ptf", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private JsonNode open(String name, String currency, String capital) {
        MvcTestResult result =
                api.post(ROUTE, Map.of("name", name, "referenceCurrency", currency, "initialCapital", capital), trader);
        assertThat(result).hasStatus(201);
        return api.body(result);
    }

    @Test
    void aPortfolioOpensWithItsCapitalInCashAndAJournalLine() {
        JsonNode portfolio = open("Croissance", "TND", "50000");

        assertThat(portfolio.get("referenceCurrency").asString()).isEqualTo("TND");
        assertThat(portfolio.get("cash").asString()).isEqualTo("50000.000");
        assertThat(portfolio.get("totalValue").asString()).isEqualTo("50000.000");
        assertThat(portfolio.get("profitSinceStart").asString()).isEqualTo("0.000");
        String id = portfolio.get("id").asString();
        JsonNode journal = api.body(api.get(ROUTE + "/" + id + "/transactions", trader));
        assertThat(journal).hasSize(1);
        assertThat(journal.get(0).get("kind").asString()).isEqualTo("INITIAL_CAPITAL");
        assertThat(journal.get(0).get("amount").asString()).isEqualTo("50000.000");
        assertThat(journal.get(0).get("currency").asString()).isEqualTo("TND");
    }

    @Test
    void aUserHasSeveralPortfoliosEachWithItsOwnCurrency() {
        open("Dollars", "USD", "100000");
        open("Yens", "JPY", "10000000");

        JsonNode list = api.body(api.get(ROUTE, trader));

        assertThat(list).hasSize(2);
        assertThat(list.get(0).get("name").asString()).isEqualTo("Dollars");
        assertThat(list.get(1).get("referenceCurrency").asString()).isEqualTo("JPY");
    }

    @Test
    void amountsKeepTheDecimalsOfTheirCurrency() {
        JsonNode yen = open("Sans décimale", "JPY", "1000000.5");
        JsonNode dollar = open("Deux décimales", "USD", "2500.505");

        assertThat(yen.get("cash").asString()).isEqualTo("1000000");
        assertThat(dollar.get("cash").asString()).isEqualTo("2500.50");
    }

    @Test
    void twoPortfoliosCannotShareAName() {
        open("Doublon", "EUR", "1000");

        MvcTestResult again = api.post(
                ROUTE, Map.of("name", "doublon", "referenceCurrency", "USD", "initialCapital", "1000"), trader);

        assertThat(again).hasStatus(422);
        assertThat(api.body(again).get("code").asString()).isEqualTo("PORTFOLIO_NAME_TAKEN");
    }

    @Test
    void aMalformedOrOutOfRangeCapitalIsRefused() {
        MvcTestResult tooSmall =
                api.post(ROUTE, Map.of("name", "Petit", "referenceCurrency", "EUR", "initialCapital", "50"), trader);
        MvcTestResult notANumber =
                api.post(ROUTE, Map.of("name", "Texte", "referenceCurrency", "EUR", "initialCapital", "-1e3"), trader);
        MvcTestResult unknownCurrency =
                api.post(ROUTE, Map.of("name", "Devise", "referenceCurrency", "XYZ", "initialCapital", "1000"), trader);

        assertThat(api.body(tooSmall).get("code").asString()).isEqualTo("INITIAL_CAPITAL_OUT_OF_RANGE");
        assertThat(notANumber).hasStatus(400);
        assertThat(unknownCurrency).hasStatus(400);
    }

    @Test
    void aResetBringsTheCapitalBackAndKeepsTheWholeJournal() {
        String id = open("À remettre à zéro", "EUR", "10000").get("id").asString();
        jdbcTemplate.update("UPDATE core.portfolios SET cash = 2500 WHERE id = ?::uuid", id);

        MvcTestResult reset = api.post(ROUTE + "/" + id + "/reset", Map.of(), trader);

        assertThat(reset).hasStatusOk();
        assertThat(api.body(reset).get("cash").asString()).isEqualTo("10000.00");
        assertThat(api.body(reset).get("resetAt").isNull()).isFalse();
        JsonNode journal = api.body(api.get(ROUTE + "/" + id + "/transactions", trader));
        assertThat(journal).hasSize(2);
        assertThat(journal.get(1).get("kind").asString()).isEqualTo("RESET");
        assertThat(journal.get(1).get("amount").asString()).isEqualTo("7500.00");
        Integer audited = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'PORTFOLIO_RESET' AND target_id = ?",
                Integer.class,
                id);
        assertThat(audited).isEqualTo(1);
    }

    @Test
    void theJournalCannotBeChangedAfterTheFact() {
        String id = open("Journal", "USD", "1000").get("id").asString();

        assertThatThrownBy(() -> jdbcTemplate.update(
                        "UPDATE core.portfolio_transactions SET amount = 1 WHERE portfolio_id = ?::uuid", id))
                .rootCause()
                .hasMessageContaining("ajout seul");
        assertThatThrownBy(() ->
                        jdbcTemplate.update("DELETE FROM core.portfolio_transactions WHERE portfolio_id = ?::uuid", id))
                .rootCause()
                .hasMessageContaining("ajout seul");
    }

    @Test
    void theDashboardSaysWhatChangedSinceThePreviousVisit() {
        String id = open("Visites", "USD", "1000.00").get("id").asString();
        String route = ROUTE + "/" + id + "/visits";

        JsonNode first = api.body(api.post(route, Map.of(), trader));
        // Une visite ancienne, à 900 : le portefeuille vaut 100 de plus aujourd'hui
        jdbcTemplate.update(
                "UPDATE core.portfolio_visits SET visited_at = now() - interval '1 day', total_value = 900"
                        + " WHERE portfolio_id = ?",
                UUID.fromString(id));
        JsonNode second = api.body(api.post(route, Map.of(), trader));
        JsonNode reloaded = api.body(api.post(route, Map.of(), trader));

        assertThat(first.get("previousVisitAt").isNull()).isTrue();
        assertThat(first.get("tradeCount").asLong()).isZero();
        assertThat(second.get("previousVisitAt").isNull()).isFalse();
        assertThat(new BigDecimal(second.get("valueChange").asString())).isEqualByComparingTo("100");
        assertThat(second.get("referenceCurrency").asString()).isEqualTo("USD");
        // Recharger la page ne fait pas une nouvelle visite : le point de comparaison reste
        assertThat(reloaded.get("previousVisitAt")).isEqualTo(second.get("previousVisitAt"));
    }

    @Test
    void theVisitOfSomeoneElsesPortfolioDoesNotExist() {
        String id = open("Privé", "USD", "1000.00").get("id").asString();
        String stranger = api.login(api.registerVerifiedClient("autre", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.post(ROUTE + "/" + id + "/visits", Map.of(), stranger)).hasStatus(404);
    }

    @Test
    void aPortfolioCanBeRenamed() {
        String id = open("Ancien nom", "GBP", "1000").get("id").asString();

        MvcTestResult renamed = api.patch(ROUTE + "/" + id, Map.of("name", "Nouveau nom"), trader);

        assertThat(api.body(renamed).get("name").asString()).isEqualTo("Nouveau nom");
    }

    @Test
    void theNeighboursPortfolioDoesNotExistForMe() {
        String id = open("Le mien", "CHF", "1000").get("id").asString();
        String neighbour = api.login(api.registerVerifiedClient("voisin", "Voisin"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get(ROUTE + "/" + id, neighbour)).hasStatus(404);
        assertThat(api.post(ROUTE + "/" + id + "/reset", Map.of(), neighbour)).hasStatus(404);
        assertThat(api.body(api.get(ROUTE, neighbour))).isEmpty();
    }

    @Test
    void thePersonalDataExportListsThePortfoliosAndTheirJournal() {
        open("Exporté", "EUR", "2500");

        JsonNode export = api.body(api.get("/api/v1/me/export", trader));

        JsonNode portfolio = export.get("portefeuilles").get(0);
        assertThat(portfolio.get("name").asString()).isEqualTo("Exporté");
        assertThat(portfolio.get("journal").get(0).get("kind").asString()).isEqualTo("INITIAL_CAPITAL");
    }

    @Test
    void aRoleWithoutPortfoliosCannotOpenOne() {
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String analyst = api.login("analyste@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();

        assertThat(api.get(ROUTE, analyst)).hasStatus(403);
    }
}
