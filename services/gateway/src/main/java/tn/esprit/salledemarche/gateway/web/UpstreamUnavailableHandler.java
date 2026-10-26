package tn.esprit.salledemarche.gateway.web;

import java.net.ConnectException;
import java.net.UnknownHostException;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebExceptionHandler;
import reactor.core.publisher.Mono;
import tools.jackson.databind.json.JsonMapper;

/**
 * Service injoignable (conteneur arrêté, connexion refusée) : réponse 503 « momentanément
 * indisponible » au lieu d'un 500, car l'erreur ne vient pas du gateway. Passe avant le gestionnaire
 * d'erreurs par défaut de Spring Boot (ordre -1).
 */
@Component
@Order(-2)
public class UpstreamUnavailableHandler implements WebExceptionHandler {

    static final String MESSAGE = "Le service demandé est momentanément indisponible. Réessayez dans un instant.";

    record UnavailableBody(int status, String error, String message, String path) {}

    private final JsonMapper jsonMapper;

    public UpstreamUnavailableHandler(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable error) {
        ServerHttpResponse response = exchange.getResponse();
        if (!isUpstreamUnreachable(error) || response.isCommitted()) {
            return Mono.error(error);
        }
        HttpStatus status = HttpStatus.SERVICE_UNAVAILABLE;
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        UnavailableBody body = new UnavailableBody(
                status.value(),
                status.getReasonPhrase(),
                MESSAGE,
                exchange.getRequest().getPath().value());
        byte[] json = jsonMapper.writeValueAsBytes(body);
        return response.writeWith(Mono.just(response.bufferFactory().wrap(json)));
    }

    /** Vrai si l'erreur (ou une de ses causes) signifie que le service appelé ne répond pas du tout. */
    static boolean isUpstreamUnreachable(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConnectException || cause instanceof UnknownHostException) {
                return true;
            }
        }
        return false;
    }
}
