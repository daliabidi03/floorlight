package tn.esprit.floorlight.shared;

import java.util.List;

/**
 * Erreur métier attendue, traduite en réponse HTTP au format Problem Details (RFC 9457) avec un
 * message en français et un {@code code} stable que l'interface peut reconnaître.
 */
public class BusinessException extends RuntimeException {

    /** Nature de l'erreur : elle détermine le statut HTTP. */
    public enum Kind {
        /** 400 : la demande est invalide (ex. mot de passe trop faible, lien expiré). */
        INVALID_REQUEST,
        /** 401 : identité non prouvée (ex. identifiants incorrects). */
        AUTHENTICATION_FAILED,
        /** 403 : identité prouvée mais action interdite (ex. e-mail non vérifié). */
        FORBIDDEN,
        /** 404 : la ressource n'existe pas. */
        NOT_FOUND,
        /** 409 : la ressource a changé entre-temps (ex. ordre exécuté pendant son annulation). */
        CONFLICT,
        /** 422 : la demande est comprise mais enfreint une règle métier. */
        RULE_VIOLATION,
        /** 503 : un service nécessaire ne répond pas (ex. service d'exécution) ; réessayer plus tard. */
        UNAVAILABLE
    }

    private final Kind kind;
    private final String code;
    private final List<String> violations;

    public BusinessException(Kind kind, String code, String message) {
        this(kind, code, message, List.of());
    }

    public BusinessException(Kind kind, String code, String message, List<String> violations) {
        super(message);
        this.kind = kind;
        this.code = code;
        this.violations = List.copyOf(violations);
    }

    public Kind kind() {
        return kind;
    }

    public String code() {
        return code;
    }

    /** Détail des règles enfreintes, affiché sous le champ concerné. */
    public List<String> violations() {
        return violations;
    }
}
