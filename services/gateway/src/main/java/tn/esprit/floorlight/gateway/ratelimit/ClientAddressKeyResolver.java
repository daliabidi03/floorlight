package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import tn.esprit.floorlight.gateway.web.ClientAddresses;

/** Clé de quota « adresse IP du client » : l'adresse réelle, lue par {@link ClientAddresses}. */
public class ClientAddressKeyResolver implements KeyResolver {

    static final String KEY_PREFIX = "ip:";

    @Override
    public Mono<String> resolve(ServerWebExchange exchange) {
        return Mono.justOrEmpty(ClientAddresses.of(exchange)).map(address -> KEY_PREFIX + address);
    }
}
