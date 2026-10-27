package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import reactor.core.publisher.Mono;

/**
 * {@link RedisRateLimiter} dont le compteur Redis porte le nom du quota au lieu de celui de la
 * route : un utilisateur a un seul quota pour tous les services. Sans cela, il aurait 20 requêtes
 * par seconde vers chacun des quatre services.
 */
public class SharedQuotaRateLimiter extends RedisRateLimiter {

    private final String quotaName;

    public SharedQuotaRateLimiter(String quotaName, RateLimitProperties.Quota quota) {
        super(quota.replenishRate(), quota.burstCapacity(), quota.requestedTokens());
        this.quotaName = quotaName;
    }

    @Override
    public Mono<Response> isAllowed(String routeId, String clientKey) {
        return super.isAllowed(quotaName, clientKey);
    }
}
