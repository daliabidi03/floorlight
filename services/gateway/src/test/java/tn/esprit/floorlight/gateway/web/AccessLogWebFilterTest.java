package tn.esprit.floorlight.gateway.web;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.slf4j.event.KeyValuePair;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

/** Reproduit le bug du 26/10/2026 : la ligne d'accès n'était jamais écrite (ClassCastException avalée). */
class AccessLogWebFilterTest {

    private final Logger accessLogger = (Logger) LoggerFactory.getLogger("floorlight.access");
    private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

    @BeforeEach
    void captureAccessLog() {
        appender.start();
        accessLogger.addAppender(appender);
    }

    @AfterEach
    void releaseAccessLog() {
        accessLogger.detachAppender(appender);
    }

    @Test
    void writesOneAccessLineWithTheCorrelationIdOfTheRequest() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/health"));
        exchange.getAttributes().put(CorrelationIdWebFilter.ATTRIBUTE, "trace-42");
        exchange.getResponse().setStatusCode(HttpStatus.OK);

        new AccessLogWebFilter().filter(exchange, ignored -> Mono.empty()).block();

        assertThat(appender.list).hasSize(1);
        Map<String, Object> fields = appender.list.getFirst().getKeyValuePairs().stream()
                .collect(Collectors.toMap(pair -> pair.key, pair -> pair.value));
        assertThat(fields)
                .containsEntry("method", "GET")
                .containsEntry("path", "/api/v1/health")
                .containsEntry("status", 200)
                .containsEntry("correlationId", "trace-42")
                .containsKey("durationMs");
    }

    @Test
    void stillWritesTheLineWhenTheCorrelationIdIsMissing() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/nowhere"));

        new AccessLogWebFilter().filter(exchange, ignored -> Mono.empty()).block();

        assertThat(appender.list).hasSize(1);
        assertThat(appender.list.getFirst().getKeyValuePairs())
                .extracting(KeyValuePair::toString)
                .contains("correlationId=\"null\"");
    }

    /**
     * Les réponses 429 (rate limiting) et 503 (service arrêté) reçoivent leur statut d'un gestionnaire
     * d'erreurs, après les filtres : la ligne d'accès doit tout de même porter ce statut.
     */
    @Test
    void recordsTheStatusChosenByAnErrorHandlerAfterTheFilters() {
        MockServerWebExchange exchange = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/ai/health"));
        exchange.getAttributes().put(CorrelationIdWebFilter.ATTRIBUTE, "trace-43");

        new AccessLogWebFilter()
                .filter(exchange, ignored -> Mono.error(new IllegalStateException("service injoignable")))
                // Comme Spring WebFlux : le gestionnaire d'erreurs répond une fois les filtres terminés.
                .onErrorResume(error -> {
                    exchange.getResponse().setStatusCode(HttpStatus.SERVICE_UNAVAILABLE);
                    return exchange.getResponse().setComplete();
                })
                .block();

        assertThat(appender.list).hasSize(1);
        Map<String, Object> fields = appender.list.getFirst().getKeyValuePairs().stream()
                .collect(Collectors.toMap(pair -> pair.key, pair -> pair.value));
        assertThat(fields).containsEntry("status", 503).containsEntry("correlationId", "trace-43");
    }
}
