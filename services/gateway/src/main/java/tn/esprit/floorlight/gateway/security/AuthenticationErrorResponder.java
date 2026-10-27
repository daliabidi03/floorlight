package tn.esprit.floorlight.gateway.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.server.ServerAuthenticationEntryPoint;
import org.springframework.security.web.server.WebFilterExchange;
import org.springframework.security.web.server.authentication.ServerAuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import tn.esprit.floorlight.gateway.web.GatewayProblem;
import tn.esprit.floorlight.gateway.web.ProblemDetailsWriter;

/**
 * Réponses du gateway quand l'authentification échoue :
 *
 * <ul>
 *   <li>pas de jeton, ou jeton refusé (signature, expiration, émetteur, audience) : 401 ;
 *   <li>jeton impossible à vérifier parce que core-api ne fournit pas ses clés (arrêté, en panne) :
 *       503, car l'utilisateur n'y est pour rien et doit simplement réessayer.
 * </ul>
 */
@Component
class AuthenticationErrorResponder implements ServerAuthenticationEntryPoint, ServerAuthenticationFailureHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(AuthenticationErrorResponder.class);

    /** RFC 6750 : un 401 indique le schéma d'authentification attendu. */
    static final String BEARER_CHALLENGE = "Bearer";

    private final ProblemDetailsWriter problemDetailsWriter;

    AuthenticationErrorResponder(ProblemDetailsWriter problemDetailsWriter) {
        this.problemDetailsWriter = problemDetailsWriter;
    }

    /** Route protégée appelée sans jeton valide. */
    @Override
    public Mono<Void> commence(ServerWebExchange exchange, AuthenticationException exception) {
        exchange.getResponse().getHeaders().set(HttpHeaders.WWW_AUTHENTICATE, BEARER_CHALLENGE);
        return problemDetailsWriter.write(exchange, GatewayProblem.UNAUTHENTICATED);
    }

    /** Jeton présent mais refusé, ou impossible à vérifier. */
    @Override
    public Mono<Void> onAuthenticationFailure(WebFilterExchange webFilterExchange, AuthenticationException exception) {
        ServerWebExchange exchange = webFilterExchange.getExchange();
        if (exception instanceof AuthenticationServiceException) {
            LOGGER.warn("Vérification du jeton impossible : {}", exception.getMessage());
            return problemDetailsWriter.write(exchange, GatewayProblem.AUTHENTICATION_UNAVAILABLE);
        }
        return commence(exchange, exception);
    }
}
