package tn.esprit.floorlight.risk.infrastructure;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import java.time.Duration;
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

/**
 * Indicateurs de risque calculés chez market-engine ({@code POST /internal/v1/risk/report}, ADR-012
 * D13), avec les protections de CLAUDE.md §5 : délais du client (2 s, 5 s), une nouvelle tentative
 * après 200 ms si le réseau a échoué (calcul pur), disjoncteur (50 % d'échecs sur 10 appels → 10 s
 * sans appel).
 */
@Component
class MarketEngineRiskCalculator implements RiskCalculator {

    static final String REPORT_PATH = "/internal/v1/risk/report";
    static final String COMPARE_PATH = "/internal/v1/risk/compare";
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

    MarketEngineRiskCalculator(@Qualifier("marketEngineRestClient") RestClient client) {
        this.client = client;
    }

    /** Corps de la requête : montants en texte décimal, jamais en nombre à virgule flottante. */
    record ReportRequest(String referenceCurrency, String cash, List<HoldingRequest> holdings) {}

    record HoldingRequest(String symbol, String quantity, String value) {}

    record CompositionRequest(String cash, List<HoldingRequest> holdings) {}

    record CompareRequest(String referenceCurrency, CompositionRequest before, CompositionRequest after) {}

    @Override
    public RiskReport report(RiskQuery query) {
        return protectedPost(REPORT_PATH, requestOf(query), RiskReport.class);
    }

    @Override
    public RiskComparison compare(RiskQuery before, RiskQuery after) {
        CompareRequest request =
                new CompareRequest(before.referenceCurrency(), compositionOf(before), compositionOf(after));
        return protectedPost(COMPARE_PATH, request, RiskComparison.class);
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
        ReportRequest request = requestOf(query);
        return new CompositionRequest(request.cash(), request.holdings());
    }

    private static ReportRequest requestOf(RiskQuery query) {
        return new ReportRequest(
                query.referenceCurrency(),
                query.cash().toPlainString(),
                query.holdings().stream()
                        .map(holding -> new HoldingRequest(
                                holding.symbol(),
                                holding.quantity().toPlainString(),
                                holding.value().toPlainString()))
                        .toList());
    }
}
