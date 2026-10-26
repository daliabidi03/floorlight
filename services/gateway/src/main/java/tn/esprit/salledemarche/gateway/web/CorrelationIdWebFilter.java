package tn.esprit.salledemarche.gateway.web;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/**
 * Crée (ou valide) le correlation-id de chaque requête, le transmet au service appelé et le renvoie
 * au navigateur (NFR-05, ADR-002 D11). S'applique à toutes les requêtes, même celles sans route.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdWebFilter implements WebFilter {

    public static final String ATTRIBUTE = CorrelationIdWebFilter.class.getName() + ".correlationId";

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        String correlationId =
                CorrelationIds.resolve(exchange.getRequest().getHeaders().getFirst(CorrelationIds.HEADER));
        ServerHttpRequest forwardedRequest = exchange.getRequest()
                .mutate()
                .headers(headers -> headers.set(CorrelationIds.HEADER, correlationId))
                .build();
        exchange.getResponse().getHeaders().set(CorrelationIds.HEADER, correlationId);
        exchange.getAttributes().put(ATTRIBUTE, correlationId);
        return chain.filter(exchange.mutate().request(forwardedRequest).build());
    }
}
