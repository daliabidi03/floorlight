package tn.esprit.floorlight.gateway.web;

import org.springframework.http.HttpStatus;

/**
 * Erreurs produites par le gateway lui-même. Chacune devient une réponse Problem Details (RFC 9457)
 * dont la propriété {@code code} reprend le nom de la constante (ADR-005 §6).
 */
public enum GatewayProblem {
    UNAUTHENTICATED(
            HttpStatus.UNAUTHORIZED, "Non authentifié", "Jeton d'accès absent, expiré ou invalide. Reconnectez-vous."),
    AUTHENTICATION_UNAVAILABLE(
            HttpStatus.SERVICE_UNAVAILABLE,
            "Authentification indisponible",
            "La vérification de votre session est momentanément impossible. Réessayez dans un instant."),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "Trop de requêtes", "Trop de requêtes. Réessayez dans un instant."),
    /** Le service appelé ne répond pas du tout (conteneur arrêté, connexion refusée). */
    SERVICE_UNAVAILABLE(
            HttpStatus.SERVICE_UNAVAILABLE,
            "Service indisponible",
            "Le service demandé est momentanément indisponible. Réessayez dans un instant.");

    private final HttpStatus status;
    private final String title;
    private final String detail;

    GatewayProblem(HttpStatus status, String title, String detail) {
        this.status = status;
        this.title = title;
        this.detail = detail;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }

    public String detail() {
        return detail;
    }
}
