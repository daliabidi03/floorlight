package tn.esprit.floorlight.gateway.web;

import java.net.InetSocketAddress;
import java.util.Optional;
import org.springframework.cloud.gateway.support.ipresolver.RemoteAddressResolver;
import org.springframework.cloud.gateway.support.ipresolver.XForwardedRemoteAddressResolver;
import org.springframework.web.server.ServerWebExchange;

/**
 * L'adresse réelle du client. Le gateway est derrière le Nginx du conteneur web, qui ajoute
 * l'adresse qu'il voit à la fin de {@code X-Forwarded-For} : on ne croit que cette dernière valeur
 * (un client peut écrire ce qu'il veut au début de l'en-tête). Sans l'en-tête, on prend l'adresse de
 * la connexion. Une seule lecture pour les quotas et pour les services (ADR-051 D8).
 */
public final class ClientAddresses {

    /** L'en-tête où le gateway transmet cette adresse aux services ; celui du client est écrasé. */
    public static final String HEADER = "X-Floorlight-Client-Address";

    /** Un seul proxy de confiance devant le gateway : le Nginx du conteneur web. */
    private static final int TRUSTED_PROXY_COUNT = 1;

    private static final RemoteAddressResolver RESOLVER =
            XForwardedRemoteAddressResolver.maxTrustedIndex(TRUSTED_PROXY_COUNT);

    private ClientAddresses() {}

    public static Optional<String> of(ServerWebExchange exchange) {
        return Optional.ofNullable(RESOLVER.resolve(exchange)).map(InetSocketAddress::getHostString);
    }
}
