package tn.esprit.floorlight.gateway.web;

import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

/** Écrit une erreur du gateway au format Problem Details (RFC 9457, {@code application/problem+json}). */
@Component
public class ProblemDetailsWriter {

    /** « about:blank » : le titre suffit à décrire l'erreur, aucune page de documentation dédiée. */
    static final String PROBLEM_TYPE = "about:blank";

    /** {@code instance} : chemin de la requête concernée (RFC 9457 §3.1.5). */
    record ProblemBody(String type, String title, int status, String detail, String instance, String code) {}

    private final JsonMapper jsonMapper;

    public ProblemDetailsWriter(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    public Mono<Void> write(ServerWebExchange exchange, GatewayProblem problem) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(problem.status());
        response.getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        ProblemBody body = new ProblemBody(
                PROBLEM_TYPE,
                problem.title(),
                problem.status().value(),
                problem.detail(),
                exchange.getRequest().getPath().value(),
                problem.name());
        byte[] json = jsonMapper.writeValueAsBytes(body);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(json)));
    }
}
