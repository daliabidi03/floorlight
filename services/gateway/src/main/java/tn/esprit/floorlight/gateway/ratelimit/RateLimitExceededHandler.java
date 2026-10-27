package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebExceptionHandler;
import reactor.core.publisher.Mono;
import tn.esprit.floorlight.gateway.web.GatewayProblem;
import tn.esprit.floorlight.gateway.web.ProblemDetailsWriter;

/**
 * Quota dépassé : le filtre RequestRateLimiter lève une erreur 429 (option {@code throw-on-limit})
 * et ce gestionnaire répond en Problem Details, avec l'en-tête {@code Retry-After}. Passe avant le
 * gestionnaire d'erreurs par défaut de Spring Boot (ordre -1).
 */
@Component
@Order(-2)
public class RateLimitExceededHandler implements WebExceptionHandler {

    static final long MINIMUM_RETRY_AFTER_SECONDS = 1;

    private final ProblemDetailsWriter problemDetailsWriter;

    public RateLimitExceededHandler(ProblemDetailsWriter problemDetailsWriter) {
        this.problemDetailsWriter = problemDetailsWriter;
    }

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable error) {
        if (!(error instanceof HttpClientErrorException.TooManyRequests)
                || exchange.getResponse().isCommitted()) {
            return Mono.error(error);
        }
        HttpHeaders headers = exchange.getResponse().getHeaders();
        headers.set(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds(headers)));
        return problemDetailsWriter.write(exchange, GatewayProblem.RATE_LIMITED);
    }

    /**
     * Temps pour regagner les jetons d'une requête : jetons demandés ÷ jetons regagnés par seconde,
     * arrondi à la seconde supérieure. Les deux valeurs viennent des en-têtes ajoutés par le
     * RedisRateLimiter ; sans elles, une seconde.
     */
    static long retryAfterSeconds(HttpHeaders rateLimitHeaders) {
        String replenishRate = rateLimitHeaders.getFirst(RedisRateLimiter.REPLENISH_RATE_HEADER);
        String requestedTokens = rateLimitHeaders.getFirst(RedisRateLimiter.REQUESTED_TOKENS_HEADER);
        if (replenishRate == null || requestedTokens == null) {
            return MINIMUM_RETRY_AFTER_SECONDS;
        }
        long seconds = Math.ceilDiv(Long.parseLong(requestedTokens), Long.parseLong(replenishRate));
        return Math.max(MINIMUM_RETRY_AFTER_SECONDS, seconds);
    }
}
