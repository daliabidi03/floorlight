package tn.esprit.floorlight.trading.infrastructure;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.shared.ReplayedInstant;
import tn.esprit.floorlight.trading.domain.ExecutionModel;
import tn.esprit.floorlight.trading.domain.ExecutionQuery;
import tn.esprit.floorlight.trading.domain.SimulatedFill;
import tn.esprit.floorlight.trading.domain.SimulationOutcome;
import tn.esprit.floorlight.trading.domain.WaitReason;

/**
 * Le modèle d'exécution unique, appelé chez market-engine ({@code POST /internal/v1/executions/simulate},
 * ADR-002 D7), avec les protections de CLAUDE.md §5 :
 *
 * <ul>
 *   <li>délais de connexion (2 s) et de réponse (5 s) du client ;
 *   <li>une nouvelle tentative après 200 ms si le réseau a échoué (le calcul est pur : le refaire
 *       est sans risque) ;
 *   <li>un disjoncteur : après 50 % d'échecs sur les 10 derniers appels, plus aucun appel pendant
 *       10 s, la réponse « indisponible » est immédiate.
 * </ul>
 */
@Component
class MarketEngineExecutionModel implements ExecutionModel {

    static final String SIMULATE_PATH = "/internal/v1/executions/simulate";
    private static final String NAME = "market-engine-executions";

    private final RestClient client;
    private final CircuitBreaker circuitBreaker = CircuitBreaker.of(
            NAME,
            CircuitBreakerConfig.custom()
                    .failureRateThreshold(50)
                    .slidingWindowSize(10)
                    .minimumNumberOfCalls(5)
                    .waitDurationInOpenState(Duration.ofSeconds(10))
                    // Une demande refusée (4xx) n'est pas une panne du service
                    .ignoreExceptions(HttpClientErrorException.class)
                    .build());
    private final Retry retry = Retry.of(
            NAME,
            RetryConfig.custom()
                    .maxAttempts(2)
                    .waitDuration(Duration.ofMillis(200))
                    .retryExceptions(ResourceAccessException.class)
                    .build());

    private final ReplayedInstant replayedInstant;

    MarketEngineExecutionModel(
            @Qualifier("marketEngineRestClient") RestClient client, ReplayedInstant replayedInstant) {
        this.client = client;
        this.replayedInstant = replayedInstant;
    }

    /** Corps de la requête : montants en texte décimal, jamais en nombre à virgule flottante. */
    record SimulationRequest(
            String symbol,
            String side,
            String orderType,
            String quantity,
            String limitPrice,
            String stopPrice,
            boolean isStopTriggered,
            String price,
            // Absent sur la plateforme ; instant passé d'un ordre rejoué (ADR-017)
            Instant at) {}

    record FillPayload(
            BigDecimal quantity,
            BigDecimal price,
            BigDecimal notional,
            BigDecimal commission,
            BigDecimal spreadCost,
            BigDecimal impactCost) {}

    record SimulationPayload(
            String status,
            String waitReason,
            boolean isStopTriggered,
            FillPayload fill,
            String modelVersion,
            int parametersVersion,
            Instant sessionClosesAt) {}

    @Override
    public SimulationOutcome simulate(ExecutionQuery query) {
        Supplier<SimulationPayload> call = () -> client.post()
                .uri(SIMULATE_PATH)
                .body(requestOf(query, replayedInstant.current().orElse(null)))
                .retrieve()
                .body(SimulationPayload.class);
        Supplier<SimulationPayload> protectedCall =
                CircuitBreaker.decorateSupplier(circuitBreaker, Retry.decorateSupplier(retry, call));
        SimulationPayload payload;
        try {
            payload = protectedCall.get();
        } catch (RestClientException | CallNotPermittedException failure) {
            throw new ExecutionModelUnavailable(failure.getClass().getSimpleName(), failure);
        }
        if (payload == null) {
            throw new ExecutionModelUnavailable("réponse vide", null);
        }
        return outcomeOf(payload);
    }

    private static SimulationRequest requestOf(ExecutionQuery query, Instant at) {
        return new SimulationRequest(
                query.symbol(),
                query.side().name(),
                query.type().name(),
                query.quantity().toPlainString(),
                plain(query.limitPrice()),
                plain(query.stopPrice()),
                query.isStopTriggered(),
                query.price().toPlainString(),
                at);
    }

    private static SimulationOutcome outcomeOf(SimulationPayload payload) {
        Optional<SimulatedFill> fill = Optional.ofNullable(payload.fill())
                .map(found -> new SimulatedFill(
                        found.quantity(),
                        found.price(),
                        found.notional(),
                        found.commission(),
                        found.spreadCost(),
                        found.impactCost()));
        return new SimulationOutcome(
                fill,
                Optional.ofNullable(payload.waitReason()).map(WaitReason::valueOf),
                payload.isStopTriggered(),
                payload.modelVersion(),
                payload.parametersVersion(),
                payload.sessionClosesAt());
    }

    private static String plain(BigDecimal value) {
        return value == null ? null : value.toPlainString();
    }
}
