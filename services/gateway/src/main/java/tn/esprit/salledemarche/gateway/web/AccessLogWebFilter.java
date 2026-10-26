package tn.esprit.salledemarche.gateway.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/** Une ligne de log JSON par requête : méthode, chemin, statut, durée et correlation-id. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class AccessLogWebFilter implements WebFilter {

    private static final Logger LOGGER = LoggerFactory.getLogger("floorlight.access");
    private static final int NANOSECONDS_PER_MILLISECOND = 1_000_000;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        long startedAt = System.nanoTime();
        return chain.filter(exchange).doFinally(signal -> log(exchange, startedAt));
    }

    private static void log(ServerWebExchange exchange, long startedAt) {
        HttpStatusCode status = exchange.getResponse().getStatusCode();
        // Variable typée volontairement : sans elle, Java choisit addKeyValue(String, Supplier)
        // et la ligne n'est jamais écrite (ClassCastException avalée par Reactor).
        String correlationId = exchange.getAttribute(CorrelationIdWebFilter.ATTRIBUTE);
        LOGGER.atInfo()
                .addKeyValue("method", exchange.getRequest().getMethod().name())
                .addKeyValue("path", exchange.getRequest().getPath().value())
                .addKeyValue("status", status == null ? 0 : status.value())
                .addKeyValue("durationMs", (System.nanoTime() - startedAt) / NANOSECONDS_PER_MILLISECOND)
                .addKeyValue("correlationId", correlationId)
                .log("requête traitée");
    }
}
