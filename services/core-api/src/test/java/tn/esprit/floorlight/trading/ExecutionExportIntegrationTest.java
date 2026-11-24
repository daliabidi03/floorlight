package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tools.jackson.databind.json.JsonMapper;

/**
 * L'export détaillé de l'historique (EXT-147), calculé à la main : 10 000 USD ; 10 Apple achetées à
 * 100,50 avec 1 USD de frais (sortie 1 005, liquidités 8 994) ; 4 revendues à 100 sans frais. Le
 * coût de revient d'une action est 1 006 / 10 = 100,60 : la vente réalise 4 × (100 - 100,60) = -2,40.
 */
@IntegrationTest
class ExecutionExportIntegrationTest {

    private static final String EXPORT = "/api/v1/executions/export";
    private static final String BOM = "﻿";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private QuoteCache quotes;

    @Autowired
    private ScriptedExecutionModel model;

    private ApiClient api;
    private String trader;
    private String portfolioId;

    @BeforeEach
    void buyThenSellApple() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("export", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Principal", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
        model.thenFill("AAPL", "100.50", "1");
        trade(portfolioId, "BUY", "10");
        trade(portfolioId, "SELL", "4");
    }

    private void trade(String portfolioId, String side, String quantity) {
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId",
                                portfolioId,
                                "symbol",
                                "AAPL",
                                "side",
                                side,
                                "orderType",
                                "MARKET",
                                "quantity",
                                quantity,
                                "timeInForce",
                                "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private static String text(MvcTestResult result) throws UnsupportedEncodingException {
        return result.getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    private static List<List<String>> rows(String csv) {
        return Arrays.stream(csv.substring(BOM.length()).split("\r\n"))
                .map(line -> Arrays.asList(line.split(";", -1)))
                .toList();
    }

    private static String cell(List<List<String>> rows, int row, String header) {
        return rows.get(row).get(rows.get(0).indexOf(header));
    }

    @Test
    void everyExecutionWithItsCostsPositionCashLightAndTotals() throws UnsupportedEncodingException {
        MvcTestResult result = api.get(EXPORT + "?timeZone=Europe/Paris", trader);

        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader("X-Export-Lines")).isEqualTo("2");
        String csv = text(result);
        assertThat(csv).startsWith(BOM);
        List<List<String>> rows = rows(csv);
        assertThat(rows.get(0)).hasSize(36);
        // La vente d'abord (la plus récente), puis l'achat, puis le total
        assertThat(rows).hasSize(4);
        assertThat(cell(rows, 2, "Sens")).isEqualTo("Achat");
        assertThat(cell(rows, 2, "Fuseau horaire")).isEqualTo("Europe/Paris (UTC+01:00)");
        assertThat(cell(rows, 2, "Nom de l'instrument")).isEqualTo("Apple Inc.");
        assertThat(cell(rows, 2, "Classe d'actifs")).isEqualTo("Action");
        assertThat(cell(rows, 2, "Prix exécuté")).isEqualTo("100,5");
        assertThat(cell(rows, 2, "Frais de courtage (devise de l'instrument)")).isEqualTo("1");
        assertThat(cell(rows, 2, "Mouvement de liquidités (devise du portefeuille)"))
                .isEqualTo("-1005");
        assertThat(cell(rows, 2, "Liquidités après (devise du portefeuille)")).isEqualTo("8994");
        assertThat(cell(rows, 2, "Position après")).isEqualTo("10");
        assertThat(cell(rows, 2, "Nature du cours")).isEqualTo("Réel différé");
        assertThat(cell(rows, 2, "Feu de risque au passage")).isEqualTo("Vert");
        assertThat(cell(rows, 2, "Origine")).isEqualTo("Manuel");
        assertThat(cell(rows, 2, "Taux de change")).isEqualTo("1");
        assertThat(cell(rows, 1, "Sens")).isEqualTo("Vente");
        assertThat(cell(rows, 1, "Position après")).isEqualTo("6");
        assertThat(cell(rows, 1, "Résultat réalisé (devise du portefeuille)")).isEqualTo("-2,4");
        assertThat(cell(rows, 1, "Liquidités après (devise du portefeuille)")).isEqualTo("9394");
        assertThat(cell(rows, 3, "Date et heure")).isEqualTo("Total USD");
        assertThat(cell(rows, 3, "Portefeuille")).isEqualTo("2 exécutions");
        assertThat(cell(rows, 3, "Mouvement de liquidités (devise du portefeuille)"))
                .isEqualTo("-605");
        assertThat(cell(rows, 3, "Coût total (devise du portefeuille)")).isEqualTo("1");
        assertThat(cell(rows, 3, "Résultat réalisé (devise du portefeuille)")).isEqualTo("-2,4");
    }

    @Test
    void anotherAccountExportsNothingOfMine() throws UnsupportedEncodingException {
        String other = api.login(api.registerVerifiedClient("export-autre", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(rows(text(api.get(EXPORT, other)))).hasSize(1);
    }

    /** AUD-20 : le portefeuille d'un autre compte n'existe pas pour lui, comme ailleurs (404). */
    @Test
    void anotherAccountsPortfolioIsNotFoundNotAnEmptyFile() {
        String other = api.login(api.registerVerifiedClient("export-intrus", "Intrus"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        var refused = api.get(EXPORT + "?portfolioId=" + portfolioId, other);

        assertThat(refused).hasStatus(404);
        assertThat(api.body(refused).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
        assertThat(api.get(EXPORT + "?portfolioId=" + portfolioId, trader)).hasStatusOk();
    }

    @Test
    void theDictionaryDefinesEveryColumnAndAnUnknownTimeZoneIsRefused() throws UnsupportedEncodingException {
        List<List<String>> dictionary = rows(text(api.get(EXPORT + "/dictionary", trader)));

        // L'en-tête, 36 colonnes et la ligne des totaux
        assertThat(dictionary).hasSize(38);
        assertThat(api.get(EXPORT + "?timeZone=Mars/Olympus", trader)).hasStatus(400);
        assertThat(mockMvc.get().uri(EXPORT).exchange()).hasStatus(401);
    }
}
