package tn.esprit.floorlight.gateway.security;

import org.springframework.http.HttpMethod;
import org.springframework.security.web.server.authentication.ServerAuthenticationConverter;
import org.springframework.security.web.server.util.matcher.OrServerWebExchangeMatcher;
import org.springframework.security.web.server.util.matcher.ServerWebExchangeMatcher;
import org.springframework.security.web.server.util.matcher.ServerWebExchangeMatchers;
import reactor.core.publisher.Mono;

/** Requêtes acceptées sans jeton d'accès (ADR-005 §6). Une seule liste, utilisée partout. */
final class PublicRoutes {

    /**
     * Authentification, santé des services, informations de la plateforme, glossaire (bulles des
     * pages publiques), places de cotation de la carte de la page d'accueil, sans aucun prix
     * (EXT-11), démonstrations de la page d'accueil, sans état ni donnée de personne (ADR-015), et
     * WebSocket (le jeton arrive dans la trame STOMP CONNECT, vérifiée par core-api,
     * ADR-002 D4).
     */
    static final String[] PATHS = {
        "/api/v1/auth/**",
        "/api/v1/health",
        "/api/v1/platform/info",
        "/api/v1/glossary",
        "/api/v1/public/**",
        "/api/v1/market/health",
        "/api/v1/market/public/**",
        "/api/v1/ai/health",
        "/api/v1/risk-lab/health",
        "/ws/**"
    };

    /** Les chemins publics, plus toute requête OPTIONS (pré-vol CORS, envoyé sans jeton par le navigateur). */
    static final ServerWebExchangeMatcher MATCHER = new OrServerWebExchangeMatcher(
            ServerWebExchangeMatchers.pathMatchers(HttpMethod.OPTIONS, "/**"),
            ServerWebExchangeMatchers.pathMatchers(PATHS));

    private PublicRoutes() {}

    /**
     * Ne lit pas le jeton sur une route publique : un jeton expiré ne doit pas bloquer
     * {@code /api/v1/auth/refresh}, appelé justement pour le renouveler. L'en-tête Authorization est
     * tout de même transmis au service, qui décide.
     */
    static ServerAuthenticationConverter ignoringPublicRoutes(ServerAuthenticationConverter bearerTokenConverter) {
        return exchange -> MATCHER.matches(exchange)
                .flatMap(match -> match.isMatch() ? Mono.empty() : bearerTokenConverter.convert(exchange));
    }
}
