package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Clé de quota « utilisateur » : l'identifiant {@code sub} du JWT déjà vérifié par Spring
 * Security ; sans jeton (route publique), l'adresse IP du client.
 */
public class UserOrClientAddressKeyResolver implements KeyResolver {

    static final String KEY_PREFIX = "user:";

    private final ClientAddressKeyResolver clientAddressKeyResolver;

    public UserOrClientAddressKeyResolver(ClientAddressKeyResolver clientAddressKeyResolver) {
        this.clientAddressKeyResolver = clientAddressKeyResolver;
    }

    @Override
    public Mono<String> resolve(ServerWebExchange exchange) {
        return exchange.getPrincipal()
                .ofType(JwtAuthenticationToken.class)
                .map(authentication -> KEY_PREFIX + authentication.getName())
                .switchIfEmpty(Mono.defer(() -> clientAddressKeyResolver.resolve(exchange)));
    }
}
