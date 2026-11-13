package tn.esprit.floorlight.learning.domain;

import java.util.Optional;

/**
 * Le modèle de rédaction de Dali (ADR-074), facultatif : il reformule une réponse déjà trouvée.
 * Absent, en panne, trop lent ou au bout de son quota : rien, et la réponse du moteur reste.
 */
public interface DaliWriter {

    /** Vrai si un modèle est configuré dans {@code .env}. */
    boolean isEnabled();

    /** Le texte rédigé par le modèle, brut ; vide s'il n'a pas répondu à temps. */
    Optional<String> write(DaliPrompt.Request request);
}
