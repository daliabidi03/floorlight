package tn.esprit.floorlight.risk.infrastructure;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.shared.ReplayedInstant;

/**
 * Indicateurs de risque calculés chez market-engine ({@code POST /internal/v1/risk/report}, ADR-012
 * D13 ; {@code /risk/reports} pour un lot de la veille du marché, D17), avec les protections de CLAUDE.md §5 : délais du client (2 s, 5 s), une nouvelle tentative
 * après 200 ms si le réseau a échoué (calcul pur), disjoncteur (50 % d'échecs sur 10 appels → 10 s
 * sans appel).
 */
@Component
class MarketEngineRiskCalculator implements RiskCalculator {

    static final String REPORT_PATH = "/internal/v1/risk/report";
    static final String COMPARE_PATH = "/internal/v1/risk/compare";
    static final String REPORTS_PATH = "/internal/v1/risk/reports";
    private static final String NAME = "market-engine-risk";

    private final RestClient client;
    private final CircuitBreaker circuitBreaker = CircuitBreaker.of(
            NAME,
            CircuitBreakerConfig.custom()
                    .failureRateThreshold(50)
                    .slidingWindowSize(10)
                    .minimumNumberOfCalls(5)
                    .waitDurationInOpenState(Duration.ofSeconds(10))
                    .build());
    private final Retry retry = Retry.of(
            NAME,
            RetryConfig.custom()
                    .maxAttempts(2)
                    .waitDuration(Duration.ofMillis(200))
                    .retryExceptions(ResourceAccessException.class)
                    .build());

    private final ReplayedInstant replayedInstant;

    MarketEngineRiskCalculator(
            @Qualifier("marketEngineRestClient") RestClient client, ReplayedInstant replayedInstant) {
        this.client = client;
        this.replayedInstant = replayedInstant;
    }

    /**
     * Corps de la requête : montants en texte décimal, jamais en nombre à virgule flottante.
     * {@code asOf} : absent sur la plateforme ; jour rejoué d'un client de démonstration (ADR-017),
     * pour que son risque ne voie que les clôtures d'avant ce jour.
     */
    record ReportRequest(String referenceCurrency, String cash, List<HoldingRequest> holdings, LocalDate asOf) {}

    record HoldingRequest(String symbol, String quantity, String value) {}

    record CompositionRequest(String cash, List<HoldingRequest> holdings) {}

    record CompareRequest(
            String referenceCurrency, CompositionRequest before, CompositionRequest after, LocalDate asOf) {}

    record PortfolioRequest(String referenceCurrency, String cash, List<HoldingRequest> holdings) {}

    record BatchRequest(List<PortfolioRequest> portfolios, LocalDate asOf) {}

    record BatchResponse(List<RiskReport> reports) {}

    @Override
    public RiskReport report(RiskQuery query) {
        return protectedPost(REPORT_PATH, requestOf(query, replayedDay()), RiskReport.class);
    }

    @Override
    public RiskComparison compare(RiskQuery before, RiskQuery after) {
        CompareRequest request = new CompareRequest(
                before.referenceCurrency(), compositionOf(before), compositionOf(after), replayedDay());
        return protectedPost(COMPARE_PATH, request, RiskComparison.class);
    }

    @Override
    public List<RiskReport> reportAll(List<RiskQuery> queries) {
        if (queries.isEmpty()) {
            return List.of();
        }
        List<PortfolioRequest> portfolios = queries.stream()
                .map(query -> {
                    ReportRequest request = requestOf(query, null);
                    return new PortfolioRequest(request.referenceCurrency(), request.cash(), request.holdings());
                })
                .toList();
        BatchResponse answer =
                protectedPost(REPORTS_PATH, new BatchRequest(portfolios, replayedDay()), BatchResponse.class);
        if (answer.reports() == null || answer.reports().size() != queries.size()) {
            throw new RiskCalculatorUnavailable("un rapport manque dans la réponse du lot", null);
        }
        return answer.reports();
    }

    private LocalDate replayedDay() {
        return replayedInstant
                .current()
                .map(instant -> LocalDate.ofInstant(instant, ZoneOffset.UTC))
                .orElse(null);
    }

    private <T> T protectedPost(String path, Object body, Class<T> type) {
        Supplier<T> call = () -> client.post().uri(path).body(body).retrieve().body(type);
        Supplier<T> protectedCall =
                CircuitBreaker.decorateSupplier(circuitBreaker, Retry.decorateSupplier(retry, call));
        T answer;
        try {
            answer = protectedCall.get();
        } catch (RestClientException | CallNotPermittedException failure) {
            throw new RiskCalculatorUnavailable(failure.getClass().getSimpleName(), failure);
        }
        if (answer == null) {
            throw new RiskCalculatorUnavailable("réponse vide", null);
        }
        return answer;
    }

    private static CompositionRequest compositionOf(RiskQuery query) {
        ReportRequest request = requestOf(query, null);
        return new CompositionRequest(request.cash(), request.holdings());
    }

    private static ReportRequest requestOf(RiskQuery query, LocalDate asOf) {
        return new ReportRequest(
                query.referenceCurrency(),
                query.cash().toPlainString(),
                query.holdings().stream()
                        .map(holding -> new HoldingRequest(
                                holding.symbol(),
                                holding.quantity().toPlainString(),
                                holding.value().toPlainString()))
                        .toList(),
                asOf);
    }
}
