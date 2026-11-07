package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;

/**
 * L'assistant pédagogique (EXT-09), derrière un adaptateur : le moteur livré lit le glossaire, sans
 * aucun service externe. Un autre moteur pourrait se brancher ici sans toucher au reste.
 */
public interface VocabularyAssistant {

    /** Le terme qui répond à la question ; vide si le glossaire ne le connaît pas. */
    Optional<AssistantMatch> answer(String question, List<AssistantEntry> entries);

    /** Un terme que l'assistant peut citer. */
    record AssistantEntry(String code, String term, String definition, String example, String lessonSlug) {}

    /** Le terme trouvé, et ceux qui lui ressemblent le plus. */
    record AssistantMatch(AssistantEntry entry, List<AssistantEntry> related) {}
}
