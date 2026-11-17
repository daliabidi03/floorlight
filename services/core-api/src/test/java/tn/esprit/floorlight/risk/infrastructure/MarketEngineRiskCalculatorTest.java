package tn.esprit.floorlight.risk.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;

/** Rapport de risque demandé à un faux market-engine local (ADR-012 D13, CLAUDE.md §5). */
class MarketEngineRiskCalculatorTest {

    private static final RiskQuery KO_AND_BOND = new RiskQuery(
            "USD",
            new BigDecimal("1000.00"),
            List.of(
                    new RiskHolding("KO", new BigDecimal("60"), new BigDecimal("6000.00")),
                    new RiskHolding("UST-2031", new BigDecimal("40"), new BigDecimal("3940.00"))));
    /** Réponse de market-engine, au format de son schéma (camelCase, null pour un indicateur absent). */
    private static final String COMPLETE = """
            {"referenceCurrency": "USD", "status": "COMPLETE", "confidence": 0.95, "horizonDays": 1,
             "observations": 252, "firstDay": "2025-10-24", "lastDay": "2026-10-26",
             "exposure": {"totalValue": 10940.0, "investedValue": 9940.0, "grossExposure": 0.9086,
                          "netExposure": 0.9086, "herfindahlIndex": 0.5214, "effectivePositions": 1.918},
             "portfolio": {"periodReturn": 0.0812, "annualizedVolatility": 0.1534, "sharpeRatio": 0.31,
                           "sortinoRatio": null, "maxDrawdown": 0.1123, "beta": 0.64,
                           "losses": [{"method": "HISTORICAL", "valueAtRisk": 152.345, "valueAtRiskRatio": 0.0139,
                                       "expectedShortfall": 201.1, "expectedShortfallRatio": 0.0184}]},
             "positions": [
               {"symbol": "KO", "assetClass": "EQUITY", "value": 6000.0, "weight": 0.5484,
                "annualizedVolatility": 0.18, "valueAtRisk": 98.1, "beta": 0.71, "bond": null,
                "sector": "CONSUMER_STAPLES", "sectorLabel": "Consommation de base",
                "zone": "NORTH_AMERICA", "zoneLabel": "Amérique du Nord"},
               {"symbol": "UST-2031", "assetClass": "BOND", "value": 3940.0, "weight": 0.3601,
                "annualizedVolatility": 0.05, "valueAtRisk": 21.0, "beta": 0.02,
                "bond": {"yieldToMaturity": 0.0412, "macaulayDuration": 4.51, "modifiedDuration": 4.33,
                         "dv01": 1.706, "rateShockLoss": 170.6}}],
             "correlations": {"symbols": ["KO", "UST-2031"], "matrix": [[1.0, -0.12], [-0.12, null]]},
             "bonds": {"value": 3940.0, "modifiedDuration": 4.33, "dv01": 1.706, "rateShockLoss": 170.6},
             "diversification": {"score": 43, "level": "MEDIUM", "effectivePositions": 1.918,
                                 "assetClasses": 2, "averageCorrelation": -0.12, "positionsPoints": 9.59,
                                 "classesPoints": 8.333, "correlationPoints": 25.0},
             "largestPosition": {"symbol": "KO", "shareOfInvested": 0.6036},
             "benchmark": {"symbol": "SPX", "name": "S&P 500", "isClosestAvailable": false},
             "riskFreeRate": {"rate": 0.0375, "zone": "US", "period": "2026-09", "source": "FRED"},
             "marketMode": "REAL_DELAYED",
             "sources": [{"code": "SYNTHETIC", "name": "Historique synthétique", "url": null,
                          "licence": "Données synthétiques", "retrievedAt": null}],
             "hasSyntheticHistory": true, "simulations": 10000, "seed": 20261028,
             "allocations": [{"dimension": "SECTOR", "lines": [
               {"key": "CONSUMER_STAPLES", "label": "Consommation de base", "weight": 0.5484},
               {"key": "NOT_EQUITY", "label": "Hors actions", "weight": 0.3601},
               {"key": "CASH", "label": "Liquidités", "weight": 0.0915}]}],
             "diversificationRatio": 1.21,
             "topCorrelations": [{"first": "KO", "second": "UST-2031", "correlation": -0.12}]}
            """;

    private final AtomicReference<String> receivedBody = new AtomicReference<>();
    /** Instant rejoué du test : aucun, comme sur la plateforme, sauf si le test en donne un. */
    private final AtomicReference<Optional<Instant>> replayed = new AtomicReference<>(Optional.empty());

    private HttpServer server;

    private MarketEngineRiskCalculator calculatorAnswering(int status, String body) throws IOException {
        return calculatorAnswering(MarketEngineRiskCalculator.REPORT_PATH, status, body);
    }

    private MarketEngineRiskCalculator calculatorAnswering(String path, int status, String body) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(path, exchange -> {
            receivedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        });
        server.start();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newHttpClient());
        factory.setReadTimeout(Duration.ofSeconds(1));
        RestClient client = RestClient.builder()
                .baseUrl("http://127.0.0.1:" + server.getAddress().getPort())
                .requestFactory(factory)
                .build();
        return new MarketEngineRiskCalculator(client, replayed::get);
    }

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void aReplayedDaySendsItsDateSoThatOnlyEarlierClosesCount() throws IOException {
        // Rejeu des clients de démonstration (ADR-017) : le risque du 03/08/2026 ignore la suite
        replayed.set(Optional.of(Instant.parse("2026-08-03T15:00:00Z")));

        calculatorAnswering(200, COMPLETE).report(KO_AND_BOND);

        assertThat(receivedBody.get()).endsWith("\"asOf\":\"2026-08-03\"}");
    }

    @Test
    void theCompositionIsSentInDecimalTextAndTheReportIsRead() throws IOException {
        RiskReport report = calculatorAnswering(200, COMPLETE).report(KO_AND_BOND);

        assertThat(receivedBody.get())
                .isEqualTo("{\"referenceCurrency\":\"USD\",\"cash\":\"1000.00\",\"holdings\":["
                        + "{\"symbol\":\"KO\",\"quantity\":\"60\",\"value\":\"6000.00\"},"
                        + "{\"symbol\":\"UST-2031\",\"quantity\":\"40\",\"value\":\"3940.00\"}],"
                        + "\"asOf\":null}");
        assertThat(report.status()).isEqualTo(RiskStatus.COMPLETE);
        assertThat(report.lastDay()).contains(LocalDate.of(2026, 10, 26));
        assertThat(report.portfolio()).hasValueSatisfying(indicators -> {
            assertThat(indicators.sharpeRatio()).contains(0.31);
            assertThat(indicators.sortinoRatio()).isEmpty();
            assertThat(indicators.losses())
                    .singleElement()
                    .satisfies(loss -> assertThat(loss.method()).isEqualTo(VarMethod.HISTORICAL));
        });
        assertThat(report.positions().get(0).bond()).isEmpty();
        assertThat(report.positions().get(1).bond())
                .hasValueSatisfying(bond -> assertThat(bond.modifiedDuration()).isEqualTo(4.33));
        assertThat(report.correlations())
                .hasValueSatisfying(
                        correlations -> assertThat(correlations.matrix().get(1)).isEqualTo(Arrays.asList(-0.12, null)));
        assertThat(report.riskFreeRate())
                .hasValueSatisfying(rate -> assertThat(rate.zone()).isEqualTo("US"));
        assertThat(report.diversification()).hasValueSatisfying(diversification -> {
            assertThat(diversification.score()).isEqualTo(43);
            assertThat(diversification.averageCorrelation()).contains(-0.12);
        });
        assertThat(report.largestPosition())
                .hasValueSatisfying(largest -> assertThat(largest.symbol()).isEqualTo("KO"));
        assertThat(report.sources())
                .singleElement()
                .satisfies(source -> assertThat(source.url()).isEmpty());
        // La diversification vue de près (EXT-143) : secteur et zone de chaque position, répartition
        assertThat(report.positions().get(0).sector()).contains("CONSUMER_STAPLES");
        assertThat(report.positions().get(0).zoneLabel()).contains("Amérique du Nord");
        assertThat(report.positions().get(1).sector()).isEmpty();
        assertThat(report.weightOf(RiskReport.AllocationDimension.SECTOR, "CONSUMER_STAPLES"))
                .isEqualTo(0.5484);
        assertThat(report.diversificationRatio()).contains(1.21);
        assertThat(report.topCorrelations())
                .singleElement()
                .satisfies(pair -> assertThat(pair.first()).isEqualTo("KO"));
    }

    @Test
    void beforeAndAfterAreAskedInOneCall() throws IOException {
        RiskQuery after = new RiskQuery(
                "USD",
                new BigDecimal("0.00"),
                List.of(new RiskHolding("KO", new BigDecimal("100"), new BigDecimal("10000.00"))));

        RiskComparison comparison = calculatorAnswering(
                        MarketEngineRiskCalculator.COMPARE_PATH,
                        200,
                        "{\"before\": " + COMPLETE + ", \"after\": " + COMPLETE + "}")
                .compare(KO_AND_BOND, after);

        assertThat(receivedBody.get())
                .isEqualTo("{\"referenceCurrency\":\"USD\",\"before\":{\"cash\":\"1000.00\",\"holdings\":["
                        + "{\"symbol\":\"KO\",\"quantity\":\"60\",\"value\":\"6000.00\"},"
                        + "{\"symbol\":\"UST-2031\",\"quantity\":\"40\",\"value\":\"3940.00\"}]},"
                        + "\"after\":{\"cash\":\"0.00\",\"holdings\":["
                        + "{\"symbol\":\"KO\",\"quantity\":\"100\",\"value\":\"10000.00\"}]},"
                        + "\"asOf\":null}");
        assertThat(comparison.after().status()).isEqualTo(RiskStatus.COMPLETE);
    }

    @Test
    void severalPortfoliosAreAskedInOneCallAndReadInTheirOrder() throws IOException {
        RiskQuery cashOnly = new RiskQuery("EUR", new BigDecimal("500.00"), List.of());

        List<RiskReport> reports = calculatorAnswering(
                        MarketEngineRiskCalculator.REPORTS_PATH,
                        200,
                        "{\"reports\": [" + COMPLETE + ", " + COMPLETE.replace("\"COMPLETE\"", "\"NO_POSITION\"")
                                + "]}")
                .reportAll(List.of(KO_AND_BOND, cashOnly));

        assertThat(receivedBody.get())
                .isEqualTo("{\"portfolios\":["
                        + "{\"referenceCurrency\":\"USD\",\"cash\":\"1000.00\",\"holdings\":["
                        + "{\"symbol\":\"KO\",\"quantity\":\"60\",\"value\":\"6000.00\"},"
                        + "{\"symbol\":\"UST-2031\",\"quantity\":\"40\",\"value\":\"3940.00\"}]},"
                        + "{\"referenceCurrency\":\"EUR\",\"cash\":\"500.00\",\"holdings\":[]}],"
                        + "\"asOf\":null}");
        assertThat(reports).extracting(RiskReport::status).containsExactly(RiskStatus.COMPLETE, RiskStatus.NO_POSITION);
    }

    @Test
    void aBatchAnswerMissingAReportMakesTheCalculatorUnavailable() throws IOException {
        MarketEngineRiskCalculator calculator =
                calculatorAnswering(MarketEngineRiskCalculator.REPORTS_PATH, 200, "{\"reports\": [" + COMPLETE + "]}");

        assertThatThrownBy(() -> calculator.reportAll(List.of(KO_AND_BOND, KO_AND_BOND)))
                .isInstanceOf(RiskCalculatorUnavailable.class);
    }

    @Test
    void anEmptyBatchAsksNothing() throws IOException {
        assertThat(calculatorAnswering(MarketEngineRiskCalculator.REPORTS_PATH, 500, "{}")
                        .reportAll(List.of()))
                .isEmpty();
        assertThat(receivedBody.get()).isNull();
    }

    @Test
    void aServerErrorMakesTheCalculatorUnavailable() throws IOException {
        MarketEngineRiskCalculator calculator = calculatorAnswering(503, "{}");

        assertThatThrownBy(() -> calculator.report(KO_AND_BOND)).isInstanceOf(RiskCalculatorUnavailable.class);
    }
}
