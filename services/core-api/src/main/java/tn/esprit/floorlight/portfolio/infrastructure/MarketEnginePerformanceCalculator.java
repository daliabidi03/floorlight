package tn.esprit.floorlight.portfolio.infrastructure;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.portfolio.domain.DayState;
import tn.esprit.floorlight.portfolio.domain.PerformanceCalculator;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;

/**
 * Performance calculée chez market-engine ({@code POST /internal/v1/performance}, ADR-012 D19), avec
 * les protections de CLAUDE.md §5 : délais du client, une nouvelle tentative si le réseau a échoué
 * (calcul pur), disjoncteur (50 % d'échecs sur 10 appels → 10 s sans appel).
 */
@Component
class MarketEnginePerformanceCalculator implements PerformanceCalculator {

    static final String PERFORMANCE_PATH = "/internal/v1/performance";
    private static final String NAME = "market-engine-performance";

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

    /**
     * Une courbe identique demandée dans la minute n'est pas recalculée (AUD-21, EXT-241) : ses
     * clôtures sont celles du jour, ses états ceux du journal ; un nouvel ordre change la requête.
     */
    private static final Duration CURVE_LIFETIME = Duration.ofMinutes(1);

    private final RecentResults<PerformanceRequest, PerformanceCurve> recentCurves;

    MarketEnginePerformanceCalculator(@Qualifier("marketEngineRestClient") RestClient client, Clock clock) {
        this.client = client;
        this.recentCurves = new RecentResults<>(CURVE_LIFETIME, clock);
    }

    /** Corps de la requête : montants en texte décimal, jamais en nombre à virgule flottante. */
    record PerformanceRequest(String referenceCurrency, String openingValue, List<DayStateRequest> states) {}

    record DayStateRequest(LocalDate day, String cash, List<HeldQuantityRequest> holdings) {}

    record HeldQuantityRequest(String symbol, String quantity) {}

    @Override
    public PerformanceCurve curve(String referenceCurrency, BigDecimal openingValue, List<DayState> states) {
        PerformanceRequest request = new PerformanceRequest(
                referenceCurrency,
                openingValue.toPlainString(),
                states.stream()
                        .map(state -> new DayStateRequest(
                                state.day(),
                                state.cash().toPlainString(),
                                state.quantities().entrySet().stream()
                                        .map(held -> new HeldQuantityRequest(
                                                held.getKey(), held.getValue().toPlainString()))
                                        .toList()))
                        .toList());
        Supplier<PerformanceCurve> call = () ->
                client.post().uri(PERFORMANCE_PATH).body(request).retrieve().body(PerformanceCurve.class);
        Supplier<PerformanceCurve> protectedCall =
                CircuitBreaker.decorateSupplier(circuitBreaker, Retry.decorateSupplier(retry, call));
        return recentCurves.get(request, () -> answerOf(protectedCall));
    }

    private static PerformanceCurve answerOf(Supplier<PerformanceCurve> protectedCall) {
        PerformanceCurve answer;
        try {
            answer = protectedCall.get();
        } catch (RestClientException | CallNotPermittedException failure) {
            throw new PerformanceUnavailable(failure.getClass().getSimpleName(), failure);
        }
        if (answer == null) {
            throw new PerformanceUnavailable("réponse vide", null);
        }
        return answer;
    }
}
