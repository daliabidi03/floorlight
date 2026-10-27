package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.cloud.gateway.support.ipresolver.RemoteAddressResolver;
import org.springframework.cloud.gateway.support.ipresolver.XForwardedRemoteAddressResolver;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Clé de quota « adresse IP du client ». Le gateway est derrière le Nginx du conteneur web, qui
 * ajoute l'adresse qu'il voit à la fin de {@code X-Forwarded-For} : on ne croit que cette dernière
 * valeur (un client peut écrire ce qu'il veut au début de l'en-tête). Sans l'en-tête, on prend
 * l'adresse de la connexion.
 */
public class ClientAddressKeyResolver implements KeyResolver {

    static final String KEY_PREFIX = "ip:";

    /** Un seul proxy de confiance devant le gateway : le Nginx du conteneur web. */
    private static final int TRUSTED_PROXY_COUNT = 1;

    private final RemoteAddressResolver addressResolver =
            XForwardedRemoteAddressResolver.maxTrustedIndex(TRUSTED_PROXY_COUNT);

    @Override
    public Mono<String> resolve(ServerWebExchange exchange) {
        return Mono.justOrEmpty(addressResolver.resolve(exchange)).map(address -> KEY_PREFIX + address.getHostString());
    }
}
