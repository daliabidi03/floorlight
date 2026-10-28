package tn.esprit.floorlight.audit.domain;

/**
 * Appelants internes de confiance (ADR-002 D10) : un autre service de la plateforme, sur le réseau
 * Docker, prouve son identité par le jeton de service {@code INTERNAL_API_TOKEN}.
 */
public interface InternalCallers {

    /** Vrai si le jeton présenté est le jeton de service (comparaison en temps constant). */
    boolean isTrusted(String presentedToken);
}
