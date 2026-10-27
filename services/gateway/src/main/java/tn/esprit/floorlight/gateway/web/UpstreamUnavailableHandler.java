package tn.esprit.floorlight.gateway.web;

import java.net.ConnectException;
import java.net.UnknownHostException;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebExceptionHandler;
import reactor.core.publisher.Mono;

/**
 * Service injoignable (conteneur arrêté, connexion refusée) : réponse 503 « momentanément
 * indisponible » au format Problem Details au lieu d'un 500, car l'erreur ne vient pas du gateway.
 * Passe avant le gestionnaire d'erreurs par défaut de Spring Boot (ordre -1).
 */
@Component
@Order(-2)
public class UpstreamUnavailableHandler implements WebExceptionHandler {

    private final ProblemDetailsWriter problemDetailsWriter;

    public UpstreamUnavailableHandler(ProblemDetailsWriter problemDetailsWriter) {
        this.problemDetailsWriter = problemDetailsWriter;
    }

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable error) {
        if (!isUpstreamUnreachable(error) || exchange.getResponse().isCommitted()) {
            return Mono.error(error);
        }
        return problemDetailsWriter.write(exchange, GatewayProblem.SERVICE_UNAVAILABLE);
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
