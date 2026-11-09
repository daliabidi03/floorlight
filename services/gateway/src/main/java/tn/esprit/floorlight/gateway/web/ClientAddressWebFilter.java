package tn.esprit.floorlight.gateway.web;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/**
 * Transmet aux services l'adresse réelle du client ({@link ClientAddresses#HEADER}), toujours écrite
 * par le gateway : la valeur envoyée par le client est remplacée, ou retirée si l'adresse est
 * inconnue. core-api s'en sert pour reconnaître un appareil (alerte de nouvelle connexion, EXT-52).
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class ClientAddressWebFilter implements WebFilter {

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        ServerHttpRequest forwardedRequest = exchange.getRequest()
                .mutate()
                .headers(headers -> ClientAddresses.of(exchange)
                        .ifPresentOrElse(
                                address -> headers.set(ClientAddresses.HEADER, address),
                                () -> headers.remove(ClientAddresses.HEADER)))
                .build();
        return chain.filter(exchange.mutate().request(forwardedRequest).build());
    }
}
