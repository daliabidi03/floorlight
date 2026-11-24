package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.List;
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

    /**
     * Un modèle configuré, et jusqu'à quand il se repose après avoir atteint son quota (nul s'il
     * est disponible) : le tableau de bord de l'administration le montre (EXT-127). Jamais la clé.
     */
    record ModelState(String name, Instant restingUntil) {}

    /** L'état de chaque modèle configuré, dans l'ordre où ils sont essayés ; vide sans modèle. */
    default List<ModelState> modelStates() {
        return List.of();
    }

    /** Chez qui part une question (AUD-25) ; vide sans modèle configuré. */
    default Optional<DaliModelProvider> provider() {
        return Optional.empty();
    }
}
